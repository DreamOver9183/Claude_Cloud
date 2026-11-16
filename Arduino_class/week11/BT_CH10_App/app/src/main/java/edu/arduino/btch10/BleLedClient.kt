package edu.arduino.btch10

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.BluetoothLeScanner
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.util.Log
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow

const val TAG = "BtCh10"

data class FoundDevice(val address: String, val name: String, val rssi: Int, val device: BluetoothDevice)

/** label 是寫死的字串，release 版經 R8 改名後 log 仍然看得懂。 */
sealed class BleState(val label: String) {
    data class Idle(val message: String? = null) : BleState("Idle")
    data class Scanning(val devices: List<FoundDevice>) : BleState("Scanning")
    data class Connecting(val device: FoundDevice) : BleState("Connecting")
    data class Ready(val device: FoundDevice) : BleState("Ready")
}

sealed interface BleEvent {
    data class Notify(val code: Int) : BleEvent
    data class WriteDone(val cmd: LedCmd, val ok: Boolean) : BleEvent
}

/**
 * BT_CH10 韌體的 BLE 用戶端。
 *
 * 執行緒模型：所有內部狀態只在 main thread 讀寫。GATT／掃描回呼一律 post 回 main thread，
 * 所以 teardown、逾時、斷線與藍牙關閉事件都依序執行，不會互相踩到。
 * 權限由 MainActivity 在呼叫前確認；中途被撤銷時以 SecurityException 走 teardown。
 */
@SuppressLint("MissingPermission")
class BleLedClient(context: Context) {

    private val appContext = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private val adapter: BluetoothAdapter? =
        appContext.getSystemService(BluetoothManager::class.java)?.adapter

    private val _state = MutableStateFlow<BleState>(BleState.Idle())
    val state: StateFlow<BleState> = _state.asStateFlow()

    private val _events = Channel<BleEvent>(Channel.BUFFERED)
    val events: Flow<BleEvent> = _events.receiveAsFlow()

    private var scanner: BluetoothLeScanner? = null
    private val found = LinkedHashMap<String, FoundDevice>()
    private var currentGatt: BluetoothGatt? = null
    private var rxChar: BluetoothGattCharacteristic? = null

    private data class PendingWrite(val id: Int, val cmd: LedCmd)
    private var pendingWrite: PendingWrite? = null
    private var writeSeq = 0
    private var writeTimeout: Runnable? = null

    private val scanTimeout = Runnable {
        stopScanInternal("timeout")
        if (_state.value is BleState.Scanning) setState(BleState.Idle())
    }
    private val connectTimeout = Runnable { teardown("連線逾時，請重新掃描") }

    private val btStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)) {
                BluetoothAdapter.STATE_TURNING_OFF, BluetoothAdapter.STATE_OFF -> teardown("藍牙已關閉")
            }
        }
    }

    init {
        val filter = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            appContext.registerReceiver(btStateReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            appContext.registerReceiver(btStateReceiver, filter)
        }
    }

    val isBluetoothOn: Boolean get() = adapter?.isEnabled == true

    // ---------------- 掃描 ----------------

    fun startScan() {
        if (_state.value !is BleState.Idle) return
        main.removeCallbacks(scanTimeout)
        val s = adapter?.takeIf { it.isEnabled }?.bluetoothLeScanner
        if (s == null) {
            setState(BleState.Idle("藍牙未開啟"))
            return
        }
        found.clear()
        setState(BleState.Scanning(emptyList()))
        val filters = listOf(ScanFilter.Builder().setServiceUuid(ParcelUuid(Protocol.NUS_SERVICE)).build())
        val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        try {
            s.startScan(filters, settings, scanCallback)
        } catch (e: SecurityException) {
            teardown("缺少藍牙權限")
            return
        }
        scanner = s
        Log.i(TAG, "scan start")
        main.postDelayed(scanTimeout, SCAN_MS)
    }

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            main.post { onFound(result) }
        }

        override fun onScanFailed(errorCode: Int) {
            main.post { teardown("掃描失敗（$errorCode）") }
        }
    }

    private fun onFound(result: ScanResult) {
        if (_state.value !is BleState.Scanning) return
        val d = result.device
        val rawName = result.scanRecord?.deviceName ?: runCatching { d.name }.getOrNull()
        val isNew = d.address !in found
        found[d.address] = FoundDevice(d.address, Protocol.displayName(rawName), result.rssi, d)
        if (isNew) Log.i(TAG, "found ${d.address} $rawName")
        setState(BleState.Scanning(found.values.sortedByDescending { it.rssi }))
    }

    private fun stopScanInternal(reason: String) {
        main.removeCallbacks(scanTimeout)
        val s = scanner ?: return
        scanner = null
        runCatching { s.stopScan(scanCallback) }
        Log.i(TAG, "scan stop reason=$reason")
    }

    // ---------------- 連線 ----------------

    fun connect(target: FoundDevice) {
        val st = _state.value
        if (st !is BleState.Idle && st !is BleState.Scanning) return
        stopScanInternal("connect")
        setState(BleState.Connecting(target))
        val g = try {
            target.device.connectGatt(appContext, false, gattCallback, BluetoothDevice.TRANSPORT_LE)
        } catch (e: SecurityException) {
            teardown("缺少藍牙權限")
            return
        }
        if (g == null) {
            teardown("無法建立連線")
            return
        }
        currentGatt = g
        main.postDelayed(connectTimeout, CONNECT_MS)
    }

    /** 使用者主動斷開或取消，不顯示訊息。 */
    fun disconnect() = teardown(null)

    fun close() {
        teardown(null)
        runCatching { appContext.unregisterReceiver(btStateReceiver) }
    }

    private val gattCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            main.post { onConnState(gatt, status, newState) }
        }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            main.post { onServices(gatt, status) }
        }

        override fun onDescriptorWrite(gatt: BluetoothGatt, descriptor: BluetoothGattDescriptor, status: Int) {
            main.post { onCccdWritten(gatt, status) }
        }

        override fun onCharacteristicWrite(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, status: Int) {
            main.post { onWriteResult(gatt, status) }
        }

        // API 33+
        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, value: ByteArray) {
            val copy = value.copyOf()
            main.post { onNotify(gatt, copy) }
        }

        // API 31～32
        @Deprecated("Deprecated in Java")
        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
            @Suppress("DEPRECATION")
            val copy = characteristic.value?.copyOf()
            main.post { onNotify(gatt, copy) }
        }
    }

    private fun onConnState(gatt: BluetoothGatt, status: Int, newState: Int) {
        if (gatt !== currentGatt) return
        if (status == BluetoothGatt.GATT_SUCCESS && newState == BluetoothProfile.STATE_CONNECTED) {
            Log.i(TAG, "gatt connected, discovering services")
            val ok = try {
                gatt.discoverServices()
            } catch (e: SecurityException) {
                false
            }
            if (!ok) teardown("無法讀取服務，請重試")
        } else {
            val msg = if (_state.value is BleState.Ready) "連線中斷，請重新掃描" else "連線失敗（$status），請重試"
            teardown(msg)
        }
    }

    private fun onServices(gatt: BluetoothGatt, status: Int) {
        if (gatt !== currentGatt) return
        if (status != BluetoothGatt.GATT_SUCCESS) {
            teardown("讀取服務失敗（$status）")
            return
        }
        val service = gatt.getService(Protocol.NUS_SERVICE)
        val tx = service?.getCharacteristic(Protocol.NUS_TX)
        val rx = service?.getCharacteristic(Protocol.NUS_RX)
        if (tx == null || rx == null) {
            teardown("這台裝置不是 BT_CH10 韌體")
            return
        }
        rxChar = rx
        val cccd = tx.getDescriptor(Protocol.CCCD)
        val ok = try {
            cccd != null && gatt.setCharacteristicNotification(tx, true) && writeCccd(gatt, cccd)
        } catch (e: SecurityException) {
            false
        }
        if (!ok) teardown("無法開啟通知，請重試")
    }

    private fun writeCccd(gatt: BluetoothGatt, cccd: BluetoothGattDescriptor): Boolean {
        val value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            gatt.writeDescriptor(cccd, value) == BluetoothStatusCodes.SUCCESS
        } else {
            @Suppress("DEPRECATION")
            cccd.value = value
            @Suppress("DEPRECATION")
            gatt.writeDescriptor(cccd)
        }
    }

    private fun onCccdWritten(gatt: BluetoothGatt, status: Int) {
        if (gatt !== currentGatt) return
        val connecting = _state.value as? BleState.Connecting ?: return
        if (status != BluetoothGatt.GATT_SUCCESS) {
            teardown("開啟通知失敗（$status）")
            return
        }
        main.removeCallbacks(connectTimeout)
        setState(BleState.Ready(connecting.device))
    }

    // ---------------- 寫入與通知 ----------------

    /** 送出 a／b；已有寫入在等回應、未連線或同步失敗時回傳 false。 */
    fun write(cmd: LedCmd): Boolean {
        if (pendingWrite != null) return false
        val g = currentGatt ?: return false
        val c = rxChar ?: return false
        if (_state.value !is BleState.Ready) return false
        val bytes = cmd.payload.toByteArray(Charsets.UTF_8)
        val ok = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                g.writeCharacteristic(c, bytes, BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT) ==
                    BluetoothStatusCodes.SUCCESS
            } else {
                c.writeType = BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
                @Suppress("DEPRECATION")
                c.value = bytes
                @Suppress("DEPRECATION")
                g.writeCharacteristic(c)
            }
        } catch (e: SecurityException) {
            teardown("缺少藍牙權限")
            return false
        }
        if (!ok) {
            Log.i(TAG, "write ${cmd.payload} -> rejected")
            return false
        }
        val id = ++writeSeq
        pendingWrite = PendingWrite(id, cmd)
        val timeout = Runnable {
            val p = pendingWrite
            if (p != null && p.id == id) {
                pendingWrite = null
                Log.i(TAG, "write ${p.cmd.payload} -> timeout")
                _events.trySend(BleEvent.WriteDone(p.cmd, false))
            }
        }
        writeTimeout = timeout
        main.postDelayed(timeout, WRITE_MS)
        return true
    }

    private fun onWriteResult(gatt: BluetoothGatt, status: Int) {
        if (gatt !== currentGatt) return
        val p = pendingWrite ?: return // 已逾時或已 teardown：忽略晚到的回呼
        pendingWrite = null
        writeTimeout?.let(main::removeCallbacks)
        val ok = status == BluetoothGatt.GATT_SUCCESS
        Log.i(TAG, "write ${p.cmd.payload} -> ${if (ok) "ok" else "fail($status)"}")
        _events.trySend(BleEvent.WriteDone(p.cmd, ok))
    }

    private fun onNotify(gatt: BluetoothGatt, value: ByteArray?) {
        if (gatt !== currentGatt) return
        val code = Protocol.parseNotify(value) ?: return
        Log.i(TAG, "notify=$code")
        _events.trySend(BleEvent.Notify(code))
    }

    // ---------------- 收尾 ----------------

    /** 可重入：已經是乾淨的 Idle 就直接返回。 */
    private fun teardown(message: String?) {
        if (currentGatt == null && scanner == null && _state.value is BleState.Idle) return
        stopScanInternal("teardown")
        main.removeCallbacks(connectTimeout)
        writeTimeout?.let(main::removeCallbacks)
        pendingWrite?.let {
            pendingWrite = null
            _events.trySend(BleEvent.WriteDone(it.cmd, false))
        }
        val g = currentGatt
        currentGatt = null
        rxChar = null
        if (g != null) {
            runCatching { g.disconnect() }
            runCatching { g.close() }
        }
        setState(BleState.Idle(message))
    }

    private fun setState(s: BleState) {
        val changedKind = _state.value.label != s.label
        _state.value = s
        if (changedKind) Log.i(TAG, "state=${s.label}")
    }

    private companion object {
        const val SCAN_MS = 10_000L
        const val CONNECT_MS = 10_000L
        const val WRITE_MS = 3_000L
    }
}

package edu.arduino.btch10

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognizerIntent
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels

class MainActivity : ComponentActivity() {

    private val vm: LedViewModel by viewModels()

    private val btPermissions = arrayOf(
        Manifest.permission.BLUETOOTH_SCAN,
        Manifest.permission.BLUETOOTH_CONNECT,
    )

    private val permissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            if (result.values.all { it }) {
                ensureBluetoothThenScan()
            } else {
                vm.showMessage("需要「鄰近裝置」權限才能掃描藍牙", MsgAction.OPEN_SETTINGS)
            }
        }

    private val enableBtLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            if (r.resultCode == RESULT_OK) vm.startScan() else vm.showMessage("需要開啟藍牙才能掃描")
        }

    private val speechLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
            // 使用者取消（按返回或點框外）時什麼都不做
            if (r.resultCode == RESULT_OK) {
                vm.onVoiceResults(r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS))
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            AppTheme {
                LedScreen(
                    vm = vm,
                    onScan = ::onScanClicked,
                    onVoice = ::onVoiceClicked,
                    onOpenSettings = ::openAppSettings,
                )
            }
        }
    }

    private fun onScanClicked() {
        val granted = btPermissions.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
        if (granted) ensureBluetoothThenScan() else permissionLauncher.launch(btPermissions)
    }

    // 呼叫前已確認 BLUETOOTH_CONNECT 權限
    @SuppressLint("MissingPermission")
    private fun ensureBluetoothThenScan() {
        if (vm.isBluetoothOn) {
            vm.startScan()
        } else {
            enableBtLauncher.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE))
        }
    }

    private fun onVoiceClicked() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-TW")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "請說「開」或「關」")
        try {
            speechLauncher.launch(intent)
        } catch (e: ActivityNotFoundException) {
            vm.showMessage("找不到語音辨識服務")
        }
    }

    private fun openAppSettings() {
        startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)),
        )
    }
}

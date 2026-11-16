package edu.arduino.btch10

import android.app.Application
import android.speech.tts.TextToSpeech
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale

data class UiState(
    val ble: BleState = BleState.Idle(),
    val ledOn: Boolean? = null, // null：連線後還沒寫入過，狀態未知
    val writing: Boolean = false,
    val lastCode: Int? = null,
    val lastStudentId: String? = null,
    val lastHeard: String? = null,
    val ttsReady: Boolean = false,
)

/** 一次性提示；action 不是 null 時 Snackbar 會多一個按鈕。 */
data class UiMessage(val text: String, val action: MsgAction? = null)

enum class MsgAction(val label: String) { OPEN_SETTINGS("開啟設定") }

class LedViewModel(app: Application) : AndroidViewModel(app), TextToSpeech.OnInitListener {

    private val client = BleLedClient(app)

    private val _ui = MutableStateFlow(UiState())
    val ui: StateFlow<UiState> = _ui.asStateFlow()

    private val _messages = Channel<UiMessage>(Channel.BUFFERED)
    val messages: Flow<UiMessage> = _messages.receiveAsFlow()

    private val tts = TextToSpeech(app, this)
    private var pendingSpeech: String? = null

    init {
        viewModelScope.launch {
            client.state.collect { s ->
                val prev = _ui.value.ble
                val reset = s is BleState.Idle || (s is BleState.Ready && prev !is BleState.Ready)
                _ui.update {
                    it.copy(
                        ble = s,
                        ledOn = if (reset) null else it.ledOn,
                        writing = if (reset) false else it.writing,
                    )
                }
                if (s is BleState.Idle && s.message != null) showMessage(s.message)
            }
        }
        viewModelScope.launch {
            client.events.collect { e ->
                when (e) {
                    is BleEvent.Notify -> onNotify(e.code)
                    is BleEvent.WriteDone -> onWriteDone(e.cmd, e.ok)
                }
            }
        }
    }

    val isBluetoothOn: Boolean get() = client.isBluetoothOn

    fun startScan() = client.startScan()
    fun connect(device: FoundDevice) = client.connect(device)
    fun disconnect() = client.disconnect()

    fun showMessage(text: String, action: MsgAction? = null) {
        _messages.trySend(UiMessage(text, action))
    }

    fun toggle() = setLed(Protocol.nextLedCmd(_ui.value.ledOn))

    fun setLed(cmd: LedCmd) {
        val s = _ui.value
        if (s.writing) return
        if (s.ble !is BleState.Ready) {
            showMessage("尚未連線")
            return
        }
        _ui.update { it.copy(writing = true) }
        if (!client.write(cmd)) {
            _ui.update { it.copy(writing = false) }
            showMessage("指令送出失敗")
        }
    }

    private fun onWriteDone(cmd: LedCmd, ok: Boolean) {
        _ui.update { it.copy(writing = false, ledOn = if (ok) cmd == LedCmd.ON else it.ledOn) }
        if (!ok) showMessage("指令送出失敗")
    }

    fun onVoiceResults(candidates: List<String>?) {
        val heard = candidates?.firstOrNull().orEmpty()
        val cmd = Protocol.pickVoiceCommand(candidates)
        Log.i(TAG, "voice=\"$heard\" -> ${cmd ?: "null"}")
        _ui.update { it.copy(lastHeard = heard) }
        if (cmd == null) showMessage("沒聽懂：『$heard』，請說「開」或「關」") else setLed(cmd)
    }

    private fun onNotify(code: Int) {
        val id = Protocol.STUDENT_IDS[code] ?: return
        _ui.update { it.copy(lastCode = code, lastStudentId = id) }
        speak(id)
    }

    fun repeatStudentId() {
        _ui.value.lastStudentId?.let(::speak)
    }

    private fun speak(id: String) {
        if (!_ui.value.ttsReady) {
            pendingSpeech = id // 引擎還沒好：先記住，onInit 成功後補唸
            return
        }
        val r = tts.speak(Protocol.spaceDigits(id), TextToSpeech.QUEUE_FLUSH, null, "student-id")
        Log.i(TAG, "tts speak=$r")
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            Log.i(TAG, "tts init=$status lang=-")
            showMessage("此手機沒有可用的語音引擎")
            return
        }
        var lang = tts.setLanguage(Locale.TRADITIONAL_CHINESE)
        if (lang < TextToSpeech.LANG_AVAILABLE) lang = tts.setLanguage(Locale.CHINESE)
        Log.i(TAG, "tts init=$status lang=$lang")
        if (lang < TextToSpeech.LANG_AVAILABLE) {
            showMessage("請到設定安裝中文語音")
            return
        }
        _ui.update { it.copy(ttsReady = true) }
        pendingSpeech?.let {
            pendingSpeech = null
            speak(it)
        }
    }

    override fun onCleared() {
        client.close()
        tts.stop()
        tts.shutdown()
    }
}

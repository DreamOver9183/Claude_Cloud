package edu.arduino.btch10

import java.util.UUID

/** 與 BT_CH10.ino 對應的 BLE 協定與純邏輯；不依賴 Android，可直接做單元測試。 */
object Protocol {
    // Nordic UART Service（BT_CH10.ino 第 12～14 行）
    val NUS_SERVICE: UUID = UUID.fromString("6E400001-B5A3-F393-E0A9-E50E24DCCA9E")
    val NUS_RX: UUID = UUID.fromString("6E400002-B5A3-F393-E0A9-E50E24DCCA9E") // 手機寫入
    val NUS_TX: UUID = UUID.fromString("6E400003-B5A3-F393-E0A9-E50E24DCCA9E") // 板子 Notify
    val CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")

    // 編號 → 學號（BT_CH10.ino 第 27～33 行）
    val STUDENT_IDS: Map<Int, String> = mapOf(
        1 to "1411032067",
        2 to "1411032068",
        3 to "1411032074",
        4 to "1411032075",
        5 to "1411032088",
    )

    /** 板子 Notify 只送單一字元 '1'～'5'，其他一律視為無效。 */
    fun parseNotify(bytes: ByteArray?): Int? {
        if (bytes == null || bytes.size != 1) return null
        val c = bytes[0].toInt().toChar()
        return if (c in '1'..'5') c - '0' else null
    }

    private val OFF_WORDS = listOf("關", "关", "熄")
    private val ON_WORDS = listOf("開", "开", "亮")

    /** 同時含「開」與「關」（例如「開關」）或都沒有時視為聽不懂。 */
    fun parseVoice(text: String): LedCmd? {
        val t = text.filterNot { it.isWhitespace() }
        val off = OFF_WORDS.any { it in t }
        val on = ON_WORDS.any { it in t }
        return when {
            on && !off -> LedCmd.ON
            off && !on -> LedCmd.OFF
            else -> null
        }
    }

    /** 只看第一個辨識候選，避免「開關」這類歧義被次要候選蓋掉。 */
    fun pickVoiceCommand(candidates: List<String>?): LedCmd? =
        candidates?.firstOrNull()?.let(::parseVoice)

    /** 點 LED 圓鈕時要送的指令；狀態未知時先開燈。 */
    fun nextLedCmd(ledOn: Boolean?): LedCmd = if (ledOn == true) LedCmd.OFF else LedCmd.ON

    /** 讓 TTS 逐字唸數字，不會唸成「十四億…」。 */
    fun spaceDigits(id: String): String = id.toList().joinToString(" ")

    fun displayName(name: String?): String = name?.takeIf { it.isNotBlank() } ?: "未知裝置"
}

enum class LedCmd(val payload: String) {
    ON("a"),
    OFF("b"),
}

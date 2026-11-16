package edu.arduino.btch10

import edu.arduino.btch10.Protocol.displayName
import edu.arduino.btch10.Protocol.nextLedCmd
import edu.arduino.btch10.Protocol.parseNotify
import edu.arduino.btch10.Protocol.parseVoice
import edu.arduino.btch10.Protocol.pickVoiceCommand
import edu.arduino.btch10.Protocol.spaceDigits
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ProtocolTest {

    @Test
    fun parseVoice_onWords() {
        assertEquals(LedCmd.ON, parseVoice("開"))
        assertEquals(LedCmd.ON, parseVoice("打開"))
        assertEquals(LedCmd.ON, parseVoice("开"))
        assertEquals(LedCmd.ON, parseVoice(" 開 燈 "))
    }

    @Test
    fun parseVoice_offWords() {
        assertEquals(LedCmd.OFF, parseVoice("關"))
        assertEquals(LedCmd.OFF, parseVoice("關掉"))
        assertEquals(LedCmd.OFF, parseVoice("关"))
    }

    @Test
    fun parseVoice_ambiguousOrUnknown_isNull() {
        assertNull(parseVoice("開關"))
        assertNull(parseVoice(""))
        assertNull(parseVoice("看"))
    }

    @Test
    fun pickVoiceCommand_onlyFirstCandidateCounts() {
        assertNull(pickVoiceCommand(null))
        assertNull(pickVoiceCommand(emptyList()))
        assertNull(pickVoiceCommand(listOf("開關", "開")))
        assertEquals(LedCmd.OFF, pickVoiceCommand(listOf("關", "開")))
    }

    @Test
    fun parseNotify_acceptsOneToFive() {
        for (n in 1..5) assertEquals(n, parseNotify(byteArrayOf(('0' + n).code.toByte())))
    }

    @Test
    fun parseNotify_rejectsOthers() {
        assertNull(parseNotify(byteArrayOf('0'.code.toByte())))
        assertNull(parseNotify(byteArrayOf('6'.code.toByte())))
        assertNull(parseNotify("12".toByteArray()))
        assertNull(parseNotify(ByteArray(0)))
        assertNull(parseNotify(null))
    }

    @Test
    fun nextLedCmd_toggles_andUnknownTurnsOn() {
        assertEquals(LedCmd.OFF, nextLedCmd(true))
        assertEquals(LedCmd.ON, nextLedCmd(false))
        assertEquals(LedCmd.ON, nextLedCmd(null))
    }

    @Test
    fun studentIds_matchFirmware() {
        assertEquals(
            mapOf(
                1 to "1411032067",
                2 to "1411032068",
                3 to "1411032074",
                4 to "1411032075",
                5 to "1411032088",
            ),
            Protocol.STUDENT_IDS,
        )
    }

    @Test
    fun spaceDigits_separatesEachDigit() {
        assertEquals("1 4 1 1 0 3 2 0 6 7", spaceDigits("1411032067"))
    }

    @Test
    fun displayName_fallsBack() {
        assertEquals("未知裝置", displayName(null))
        assertEquals("未知裝置", displayName("  "))
        assertEquals("ESP32-S3-BLE-54", displayName("ESP32-S3-BLE-54"))
    }

    @Test
    fun ledCmd_payloadMatchesFirmware() {
        assertEquals("a", LedCmd.ON.payload)
        assertEquals("b", LedCmd.OFF.payload)
    }
}

package com.brilliantdevstudio.easypos.pwa

import org.junit.Assert.*
import org.junit.Test

class PrinterChoiceTest {
    @Test fun commonModelsRankFirst() {
        for (name in listOf("XP-58", "POS80", "NS-Q822", "Bluetooth Printer"))
            assertTrue(PrinterChoice.likely(name))
        assertFalse(PrinterChoice.likely("Galaxy A05s"))
    }

    @Test fun ticketFitsNarrowRollWithoutControlCommandsAfterReset() {
        val ticket = PrinterChoice.sample()
        assertArrayEquals(byteArrayOf(27, 64), ticket.take(2).toByteArray())
        assertTrue(ticket.drop(2).all { it.toInt() in 32..126 || it.toInt() == 10 })
        assertTrue(ticket.decodeToString().lines().all { it.length <= 24 })
    }
}

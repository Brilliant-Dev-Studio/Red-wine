package com.brilliantdevstudio.easypos.pwa

import org.junit.Assert.assertEquals
import org.junit.Test

class BluetoothPrintPacingTest {
    @Test
    fun selectsSlowPacingForTheModelOverBluetooth() {
        assertEquals(BluetoothPrintPacing.SLOW, BluetoothPrintPacing.forPrinter("bluetooth", "ns-q822", "Till"))
        assertEquals(BluetoothPrintPacing.SLOW, BluetoothPrintPacing.forPrinter("bluetooth", "Printer", "NS-Q822 counter"))
        assertEquals(BluetoothPrintPacing.STANDARD, BluetoothPrintPacing.forPrinter("usb", "NS-Q822", null))
        assertEquals(BluetoothPrintPacing.STANDARD, BluetoothPrintPacing.forPrinter("bluetooth", "NS-Q8220", null))
    }

    @Test
    fun compatibilityModeSlowsAnyBluetoothPrinterOnly() {
        assertEquals(BluetoothPrintPacing.SLOW, BluetoothPrintPacing.forPrinter("bluetooth", "Printer001", "ZM04", true))
        assertEquals(BluetoothPrintPacing.STANDARD, BluetoothPrintPacing.forPrinter("bluetooth", "Printer001", "ZM04", false))
        assertEquals(BluetoothPrintPacing.STANDARD, BluetoothPrintPacing.forPrinter("usb", "Printer001", "ZM04", true))
        assertEquals(BluetoothPrintPacing.STANDARD, BluetoothPrintPacing.forPrinter("ethernet", null, null, true))
    }

    @Test
    fun extendsTheSlowWriteDeadlineForLargeReceipts() {
        assertEquals(120_000L, BluetoothPrintPacing.SLOW.writeTimeoutMs(7_000))
        assertEquals(154_320L, BluetoothPrintPacing.SLOW.writeTimeoutMs(524_288))
        assertEquals(120_000L, BluetoothPrintPacing.STANDARD.writeTimeoutMs(524_288))
    }
}

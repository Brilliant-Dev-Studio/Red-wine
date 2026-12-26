package com.brilliantdevstudio.easypos.pwa

import java.io.Closeable
import java.io.IOException
import java.io.OutputStream
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

internal interface PrinterBluetoothSocket : Closeable {
    fun connect()
    val output: OutputStream
}

/** Retry only connection establishment. No receipt bytes are written by this class. */
internal class BluetoothPrinterConnector(
    private val timer: ScheduledExecutorService,
    private val timeoutMs: Long = 8_000,
    private val retryDelayMs: Long = 300,
) {
    fun connect(factory: (compatibility: Boolean) -> PrinterBluetoothSocket): PrinterBluetoothSocket {
        var lastError: IOException? = null
        // Secure first; a fresh secure attempt handles transient SDP/socket failures.
        // Android recommends insecure RFCOMM for devices unable to authenticate secure links.
        for ((index, compatibility) in listOf(false, false, true).withIndex()) {
            if (index > 0) Thread.sleep(retryDelayMs)
            var socket: PrinterBluetoothSocket? = null
            try {
                socket = factory(compatibility)
                val pending = socket
                val connecting = AtomicBoolean(true)
                val deadline = timer.schedule({
                    if (connecting.compareAndSet(true, false)) {
                        try { pending.close() } catch (_: IOException) {}
                    }
                }, timeoutMs, TimeUnit.MILLISECONDS)
                try {
                    socket.connect()
                    if (!connecting.compareAndSet(true, false)) {
                        throw IOException("Bluetooth printer connection timed out")
                    }
                } finally {
                    deadline.cancel(false)
                }
                return socket
            } catch (error: IOException) {
                lastError = error
                try { socket?.close() } catch (_: IOException) {}
            } catch (error: Exception) {
                try { socket?.close() } catch (_: IOException) {}
                throw error
            }
        }
        throw IOException("Could not connect to the saved Bluetooth printer after automatic recovery", lastError)
    }
}

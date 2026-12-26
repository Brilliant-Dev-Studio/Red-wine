package com.brilliantdevstudio.easypos.pwa

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.Assert.*
import org.junit.Test

class BluetoothPrinterConnectorTest {
    private class FakeSocket(val action: (FakeSocket) -> Unit = {}) : PrinterBluetoothSocket {
        var closed = false
        val closedLatch = CountDownLatch(1)
        override val output = ByteArrayOutputStream()
        override fun connect() = action(this)
        override fun close() { closed = true; closedLatch.countDown() }
    }

    @Test fun recoversTransientFailureBeforeSendingAnyBytes() {
        val timer = Executors.newSingleThreadScheduledExecutor()
        try {
            val failed = FakeSocket { throw IOException("read ret: -1") }
            val good = FakeSocket()
            val modes = mutableListOf<Boolean>()
            val connected = BluetoothPrinterConnector(timer, retryDelayMs = 0).connect {
                modes.add(it)
                if (modes.size == 1) failed else good
            }
            assertSame(good, connected)
            assertEquals(listOf(false, false), modes)
            assertTrue(failed.closed)
            assertFalse(good.closed)
            assertEquals(0, good.output.size())
        } finally { timer.shutdownNow() }
    }

    @Test fun usesCompatibilitySocketOnlyAfterSecureConnectionsFail() {
        val timer = Executors.newSingleThreadScheduledExecutor()
        try {
            val sockets = mutableListOf<FakeSocket>()
            val modes = mutableListOf<Boolean>()
            val good = BluetoothPrinterConnector(timer, retryDelayMs = 0).connect { compatibility ->
                modes.add(compatibility)
                FakeSocket { if (!compatibility) throw IOException("secure link failed") }
                    .also { sockets.add(it) }
            }
            assertEquals(listOf(false, false, true), modes)
            assertTrue(sockets.take(2).all { it.closed })
            assertSame(sockets.last(), good)
        } finally { timer.shutdownNow() }
    }

    @Test fun abortsBlockedConnectionsAndReleasesEverySocket() {
        val timer = Executors.newSingleThreadScheduledExecutor()
        try {
            val sockets = mutableListOf<FakeSocket>()
            try {
                BluetoothPrinterConnector(timer, timeoutMs = 20, retryDelayMs = 0).connect {
                    FakeSocket { socket ->
                        assertTrue(socket.closedLatch.await(2, TimeUnit.SECONDS))
                        throw IOException("closed by deadline")
                    }.also { sockets.add(it) }
                }
                fail("Expected bounded connection failure")
            } catch (_: IOException) {}
            assertEquals(3, sockets.size)
            assertTrue(sockets.all { it.closed && it.output.size() == 0 })
        } finally { timer.shutdownNow() }
    }

    @Test fun neverRetriesPermissionDenialOrReceiptWriteFailure() {
        val timer = Executors.newSingleThreadScheduledExecutor()
        try {
            var calls = 0
            val denied = FakeSocket { throw SecurityException("permission denied") }
            try {
                BluetoothPrinterConnector(timer, retryDelayMs = 0).connect { calls++; denied }
                fail("Expected permission failure")
            } catch (_: SecurityException) {}
            assertEquals(1, calls)
            assertTrue(denied.closed)

            calls = 0
            val connected = BluetoothPrinterConnector(timer, retryDelayMs = 0).connect { calls++; FakeSocket() }
            // The returned connection is outside the retry scope. A failing write is never replayed.
            try { connected.use { throw IOException("partial receipt write") } } catch (_: IOException) {}
            assertEquals(1, calls)
        } finally { timer.shutdownNow() }
    }
}

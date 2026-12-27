package com.brilliantdevstudio.easypos.pwa

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import java.io.*
import java.util.UUID
import java.util.concurrent.*

internal object Thermal {
    private val connectionTimer = Executors.newSingleThreadScheduledExecutor()
    private val bluetoothConnector = BluetoothPrinterConnector(connectionTimer)
    private val SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    // Spooler supplies a pipe. PdfRenderer needs a seekable descriptor.
    fun receipt(input: ParcelFileDescriptor, cache: File, width: Int, slow: Boolean): ByteArray {
        val file = File.createTempFile("receipt", ".pdf", cache)
        try {
            ParcelFileDescriptor.AutoCloseInputStream(input).use { stream ->
                file.outputStream().use { output ->
                    val buffer = ByteArray(8192)
                    var total = 0L
                    while (true) {
                        val count = stream.read(buffer)
                        if (count < 0) break
                        total += count
                        require(total <= 32L * 1024 * 1024)
                        output.write(buffer, 0, count)
                    }
                }
            }
            val bytes = ByteArrayOutputStream()
            PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { pdf ->
                require(pdf.pageCount in 1..100)
                for (index in 0 until pdf.pageCount) pdf.openPage(index).use { page ->
                    val height = (width.toLong() * page.height / page.width).toInt()
                    require(height in 1..8192)
                    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                    try {
                        bitmap.eraseColor(Color.WHITE)
                        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
                        val row = IntArray(width)
                        var bottom = height
                        while (bottom > 0) {
                            bitmap.getPixels(row, 0, width, 0, bottom - 1, width, 1)
                            if (row.any { Color.red(it) < 240 || Color.green(it) < 240 || Color.blue(it) < 240 }) break
                            bottom--
                        }
                        if (bottom > 0) {
                            val cropped = Bitmap.createBitmap(bitmap, 0, 0, width, bottom)
                            try {
                                bytes.write(EscPosRaster.encode(cropped, width, false, slow, feed = false))
                            } finally { if (cropped !== bitmap) cropped.recycle() }
                            require(bytes.size() <= 4 * 1024 * 1024)
                        }
                    } finally { bitmap.recycle() }
                }
            }
            require(bytes.size() > 0)
            bytes.write(byteArrayOf(10, 10, 10, 10))
            return bytes.toByteArray()
        } finally { file.delete() }
    }

    @SuppressLint("MissingPermission")
    @Synchronized
    fun send(device: BluetoothDevice, bytes: ByteArray, pacing: BluetoothPrintPacing, cancelled: () -> Boolean) {
        if (cancelled()) throw CancellationException()
        val connected = try {
            bluetoothConnector.connect { compatibility ->
                if (cancelled()) throw CancellationException()
                val native = if (compatibility) device.createInsecureRfcommSocketToServiceRecord(SPP_UUID)
                else device.createRfcommSocketToServiceRecord(SPP_UUID)
                object : PrinterBluetoothSocket {
                    override fun connect() = native.connect()
                    override val output: OutputStream get() = native.outputStream
                    override fun close() = native.close()
                }
            }
        } catch (error: IOException) {
            throw error
        }
        connected.use { socket ->
            if (bytes.isEmpty()) return // Connection probe only, never write receipt bytes.
            val writeDeadline = connectionTimer.schedule({
                try { socket.close() } catch (_: IOException) {}
            }, pacing.writeTimeoutMs(bytes.size), TimeUnit.MILLISECONDS)
            // No recovery/replay after the first write: the printer may already have
            // printed part or all of the receipt. Replaying would create duplicates.
            try {
                val output = socket.output
                // Cheap Bluetooth printers have small buffers and no flow control: a whole
                // raster receipt sent at once overflows them, the image command loses bytes
                // and the rest prints as garbage text. Pace the data instead.
                var offset = 0
                while (offset < bytes.size) {
                    if (cancelled()) throw CancellationException()
                    val size = minOf(pacing.chunkSize, bytes.size - offset)
                    output.write(bytes, offset, size)
                    output.flush()
                    offset += size
                    if (offset < bytes.size) Thread.sleep(pacing.chunkDelayMs)
                }
                // Closing the socket right away can drop bytes still queued in the stack,
                // leaving the printer mid-image so the next receipt starts corrupted.
                if (bytes.isNotEmpty()) Thread.sleep(pacing.drainMs)
            } catch (error: IOException) {
                throw error
            } finally {
                writeDeadline.cancel(false)
            }
        }
    }
}

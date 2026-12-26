package com.brilliantdevstudio.easypos.pwa

import android.graphics.Bitmap
import java.io.ByteArrayOutputStream

internal object EscPosRaster {
    /**
     * One `GS v 0` raster per receipt when possible. Many low-cost printers treat each
     * raster command as a separate ticket (auto feed/cut), so 256px stripes looked like
     * many duplicate receipts from a single checkout auto-print.
     */
    private const val SINGLE_RASTER_MAX_HEIGHT = 4096
    private const val TALL_RECEIPT_STRIPE_HEIGHT = 1024

    /**
     * Compatibility mode (opt-in per printer): some low-cost printers (e.g. ZM04) reject a
     * tall `GS v 0` and print the image bytes as text. Short stripes keep each raster small.
     */
    internal const val COMPATIBLE_STRIPE_HEIGHT = 128

    /** Heights of the `GS v 0` stripes sent for an image [height] pixels tall. */
    internal fun stripeHeights(height: Int, compatibility: Boolean): List<Int> {
        require(height >= 1) { "Invalid image height" }
        val stripe = when {
            compatibility -> COMPATIBLE_STRIPE_HEIGHT
            height <= SINGLE_RASTER_MAX_HEIGHT -> height
            else -> TALL_RECEIPT_STRIPE_HEIGHT
        }
        val heights = ArrayList<Int>()
        var top = 0
        while (top < height) {
            val next = minOf(stripe, height - top)
            heights.add(next)
            top += next
        }
        return heights
    }

    fun encode(
        bitmap: Bitmap,
        targetWidth: Int,
        cutPaper: Boolean,
        compatibility: Boolean = false,
        feed: Boolean = true,
    ): ByteArray {
        require(targetWidth in 1..2048) { "Invalid printable width" }
        val scaled = if (bitmap.width == targetWidth) {
            bitmap
        } else {
            val height = (bitmap.height.toDouble() * targetWidth / bitmap.width).toInt().coerceAtLeast(1)
            Bitmap.createScaledBitmap(bitmap, targetWidth, height, true)
        }
        val output = ByteArrayOutputStream()
        output.write(byteArrayOf(0x1b, 0x40))
        output.write(byteArrayOf(0x1b, 0x61, 0x01))
        var top = 0
        for (stripeHeight in stripeHeights(scaled.height, compatibility)) {
            writeStripe(output, scaled, top, stripeHeight)
            top += stripeHeight
        }
        output.write(byteArrayOf(0x1b, 0x61, 0x00))
        if (feed) output.write(byteArrayOf(0x0a, 0x0a, 0x0a, 0x0a))
        if (cutPaper) output.write(byteArrayOf(0x1d, 0x56, 0x00))
        if (scaled !== bitmap) scaled.recycle()
        return output.toByteArray()
    }

    private fun writeStripe(output: ByteArrayOutputStream, bitmap: Bitmap, top: Int, height: Int) {
        val widthBytes = (bitmap.width + 7) / 8
        output.write(
            byteArrayOf(
                0x1d, 0x76, 0x30, 0x00,
                (widthBytes and 0xff).toByte(), ((widthBytes shr 8) and 0xff).toByte(),
                (height and 0xff).toByte(), ((height shr 8) and 0xff).toByte(),
            ),
        )
        val pixels = IntArray(bitmap.width)
        for (y in 0 until height) {
            bitmap.getPixels(pixels, 0, bitmap.width, 0, top + y, bitmap.width, 1)
            for (byteIndex in 0 until widthBytes) {
                var packed = 0
                for (bit in 0..7) {
                    val x = byteIndex * 8 + bit
                    if (x >= bitmap.width) continue
                    val color = pixels[x]
                    val alpha = color ushr 24 and 0xff
                    val red = color ushr 16 and 0xff
                    val green = color ushr 8 and 0xff
                    val blue = color and 0xff
                    val luminance = (red * 299 + green * 587 + blue * 114) / 1000
                    if (alpha > 32 && luminance < 180) packed = packed or (1 shl (7 - bit))
                }
                output.write(packed)
            }
        }
    }
}

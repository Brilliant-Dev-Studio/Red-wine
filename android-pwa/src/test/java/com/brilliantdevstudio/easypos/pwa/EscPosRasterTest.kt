package com.brilliantdevstudio.easypos.pwa

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class EscPosRasterTest {
    @Test
    fun keepsOneRasterForNormalReceipts() {
        assertEquals(listOf(2000), EscPosRaster.stripeHeights(2000, false))
        assertEquals(listOf(4096), EscPosRaster.stripeHeights(4096, false))
    }

    @Test
    fun splitsVeryTallReceiptsIntoLargeStripes() {
        assertEquals(listOf(1024, 1024, 1024, 1024, 4), EscPosRaster.stripeHeights(4100, false))
    }

    @Test
    fun compatibilityModeUsesShortStripes() {
        val heights = EscPosRaster.stripeHeights(300, true)
        assertEquals(listOf(128, 128, 44), heights)
        val tall = EscPosRaster.stripeHeights(2000, true)
        assertEquals(2000, tall.sum())
        assertTrue(tall.all { it in 1..EscPosRaster.COMPATIBLE_STRIPE_HEIGHT })
    }

    @Test
    fun compatibilityModeKeepsShortImagesWhole() {
        assertEquals(listOf(96), EscPosRaster.stripeHeights(96, true))
    }
}

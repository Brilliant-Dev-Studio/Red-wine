package com.brilliantdevstudio.easypos.pwa

internal enum class BluetoothPrintPacing(
    val chunkSize: Int,
    val chunkDelayMs: Long,
    val drainMs: Long,
) {
    STANDARD(512, 25, 800),
    SLOW(256, 60, 1500);

    fun writeTimeoutMs(byteCount: Int): Long {
        if (this == STANDARD || byteCount == 0) return 120_000L
        val gaps = (byteCount - 1) / chunkSize
        return maxOf(120_000L, gaps * chunkDelayMs + drainMs + 30_000L)
    }

    companion object {
        private val model = Regex("""\bNS[ -]?Q822\b""", RegexOption.IGNORE_CASE)

        fun forPrinter(
            transport: String?,
            deviceName: String?,
            displayName: String?,
            compatibility: Boolean = false,
        ): BluetoothPrintPacing {
            if (transport != "bluetooth") return STANDARD
            if (compatibility) return SLOW
            if (model.containsMatchIn(deviceName.orEmpty()) || model.containsMatchIn(displayName.orEmpty())) return SLOW
            return STANDARD
        }
    }
}

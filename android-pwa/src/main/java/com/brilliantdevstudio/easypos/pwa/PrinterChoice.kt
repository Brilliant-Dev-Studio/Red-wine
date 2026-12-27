package com.brilliantdevstudio.easypos.pwa

internal object PrinterChoice {
    // Ranking only. Never hide unknown models or connect without a tap.
    private val model = Regex("""printer|xprinter|peripage|rongta|esc.?pos|\b(?:pos|xp|rp|pt|bt|ns)[ _-]?(?:58|80|q822)""", RegexOption.IGNORE_CASE)
    fun likely(name: String) = model.containsMatchIn(name)

    // Short ASCII self-test for both widths. No drawer pulse, cut or sale data.
    fun sample() = byteArrayOf(27, 64) +
        "EasyPOS\nBluetooth print test\n------------------------\n0123456789     OK\n\n\n\n".toByteArray(Charsets.US_ASCII)
}

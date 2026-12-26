package com.brilliantdevstudio.easypos.pwa

import android.annotation.SuppressLint
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import android.print.*
import android.printservice.PrintJob
import android.printservice.PrintService
import android.printservice.PrinterDiscoverySession
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

@SuppressLint("MissingPermission")
class ReceiptService : PrintService() {
    private val queue = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val jobs = mutableMapOf<PrintJobId, AtomicBoolean>()

    override fun onCreatePrinterDiscoverySession(): PrinterDiscoverySession = object : PrinterDiscoverySession(),
        SharedPreferences.OnSharedPreferenceChangeListener {
        private fun refresh() {
            val address = preferences.getString("address", null)
            val id = address?.let { generatePrinterId(it) }
            removePrinters(printers.map { it.id }.filter { it != id })
            if (id == null) return
            val device = runCatching {
                if (allowed) bluetooth?.bondedDevices?.find { it.address == address } else null
            }.getOrNull()
            val caps = PrinterCapabilitiesInfo.Builder(id)
                .addMediaSize(PrintAttributes.MediaSize("58", "58 mm", 1890, 11000), false)
                .addMediaSize(PrintAttributes.MediaSize("80", "80 mm", 2835, 11000), true)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .addResolution(PrintAttributes.Resolution("thermal", "203 dpi", 203, 203), true)
                .setColorModes(PrintAttributes.COLOR_MODE_MONOCHROME, PrintAttributes.COLOR_MODE_MONOCHROME)
                .build()
            val status = if (device == null) PrinterInfo.STATUS_UNAVAILABLE else PrinterInfo.STATUS_IDLE
            val name = runCatching { device?.name }.getOrNull() ?: "Bluetooth"
            addPrinters(listOf(PrinterInfo.Builder(id, "EasyPOS · $name", status).setCapabilities(caps).build()))
        }
        override fun onStartPrinterDiscovery(priorityList: MutableList<PrinterId>) {
            preferences.registerOnSharedPreferenceChangeListener(this)
            refresh()
        }
        override fun onSharedPreferenceChanged(prefs: SharedPreferences, key: String?) = refresh()
        override fun onValidatePrinters(ids: MutableList<PrinterId>) = refresh()
        override fun onStartPrinterStateTracking(id: PrinterId) = refresh()
        override fun onStopPrinterStateTracking(id: PrinterId) {}
        override fun onStopPrinterDiscovery() = preferences.unregisterOnSharedPreferenceChangeListener(this)
        override fun onDestroy() = onStopPrinterDiscovery()
    }

    override fun onPrintJobQueued(job: PrintJob) {
        if (!job.start()) return
        val info = job.info
        val address = preferences.getString("address", null)
        val size = info.attributes?.mediaSize?.id
        if (!allowed || address == null || info.printerId != generatePrinterId(address) ||
            size !in listOf("58", "80") || info.copies !in 1..99) {
            job.fail("Check EasyPOS Bluetooth printer settings and paper size")
            return
        }
        val input = job.document.data ?: run { job.fail("Missing receipt"); return }
        val cancelled = AtomicBoolean()
        jobs[job.id] = cancelled
        val slow = preferences.getBoolean("slow", false)
        queue.execute {
            var error = "Bluetooth ဖွင့်ပြီး printer ချိတ်ထားကြောင်း စစ်ပါ။"
            val result = runCatching {
                input.use {
                    if (cancelled.get()) return@use
                    val device = bluetooth?.bondedDevices?.first { it.address == address } ?: error("Bluetooth")
                    val pacing = BluetoothPrintPacing.forPrinter("bluetooth", device.name, null, slow)
                    error = "ဘောင်ချာဖတ်မရပါ။ 58mm / 80mm ကို စစ်ပါ။"
                    val bytes = Thermal.receipt(input, cacheDir, if (size == "58") 384 else 576, slow)
                    error = "Printer ချိတ်မရပါ။ ထပ်မထုတ်ခင် ဘောင်ချာထွက်ပြီးလား စစ်ပါ။"
                    repeat(info.copies) {
                        if (!cancelled.get()) Thermal.send(device, bytes, pacing, cancelled::get)
                    }
                }
            }
            main.post {
                jobs.remove(info.id)
                when {
                    cancelled.get() -> job.cancel()
                    result.isFailure -> job.fail(error)
                    else -> job.complete()
                }
            }
        }
    }

    override fun onRequestCancelPrintJob(job: PrintJob) {
        jobs[job.id]?.set(true) ?: job.cancel()
    }

    override fun onDestroy() {
        jobs.values.forEach { it.set(true) }
        queue.shutdown()
        super.onDestroy()
    }
}

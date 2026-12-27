package com.brilliantdevstudio.easypos.pwa

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.provider.Settings
import android.view.ViewGroup.LayoutParams.*
import android.widget.*

internal val Context.preferences get() = getSharedPreferences("thermal", Context.MODE_PRIVATE)
internal val Context.bluetooth get() = getSystemService(BluetoothManager::class.java)?.adapter
internal val Context.allowed get() = Build.VERSION.SDK_INT < 31 ||
    checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED

class PrinterSetup : Activity() {
    private val worker = java.util.concurrent.Executors.newSingleThreadExecutor()
    private var picking = false
    private var notice: String? = null
    private var failed = false
    private var busy: String? = null
    private var attempt = java.util.concurrent.atomic.AtomicBoolean()

    override fun onDestroy() {
        attempt.set(true)
        worker.shutdown()
        super.onDestroy()
    }

    @SuppressLint("MissingPermission")
    private fun checkPrinter(address: String, name: String, sample: Boolean = false) {
        if (busy != null) return
        val stop = java.util.concurrent.atomic.AtomicBoolean()
        attempt = stop
        busy = if (sample) "စမ်းသပ်စာ ပို့နေပါတယ်" else "စက်နဲ့ ချိတ်ဆက်နေပါတယ်"
        notice = null
        render()
        worker.execute {
            val result = runCatching {
                val device = bluetooth?.bondedDevices?.firstOrNull { it.address == address }
                    ?: error("Pairing lost")
                val pacing = BluetoothPrintPacing.forPrinter("bluetooth", name, name, preferences.getBoolean("slow", false))
                val data = if (sample) PrinterChoice.sample() else byteArrayOf()
                Thermal.send(device, data, pacing, stop::get)
            }
            runOnUiThread {
                if (stop.get() || isDestroyed || isFinishing) return@runOnUiThread
                busy = null
                failed = result.isFailure
                notice = when {
                    failed && sample -> "ပို့တာ မပြီးပါ။ ထပ်မနှိပ်ခင် စက္ကူထွက်ပြီးသားလား စစ်ပါ။"
                    failed -> "ချိတ်မရပါ။ စက်မီးဖွင့်ပြီး တခြားဖုန်းနဲ့ ချိတ်ထားရင် ဖြုတ်ပါ။ ပြီးရင် ထပ်စမ်းပါ။"
                    sample -> "စမ်းသပ်စာ ပို့ပြီးပါပြီ။ စက္ကူပေါ်မှာ EasyPOS ပါလား စစ်ပါ။"
                    else -> {
                        preferences.edit().putString("address", address).putString("printerName", name).apply()
                        picking = false
                        "✓  စက်နဲ့ ချိတ်ဆက်စမ်းသပ်ပြီးပါပြီ"
                    }
                }
                render()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    @SuppressLint("MissingPermission")
    private fun render() {
        fun dp(px: Int) = (px * resources.displayMetrics.density).toInt()
        val brand = Color.rgb(185, 13, 73)
        val ink = Color.rgb(46, 14, 30)
        val muted = Color.rgb(108, 82, 96)
        val tint = Color.rgb(255, 239, 245)
        fun rounded(color: Int) = android.graphics.drawable.GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(16).toFloat()
        }
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(20), dp(16), dp(32))
        }
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            setBackgroundColor(Color.rgb(249, 246, 248))
            addView(panel)
        })
        fun LinearLayout.label(value: String, size: Int = 15, color: Int = muted, bold: Boolean = false) {
            addView(TextView(this@PrinterSetup).apply {
                text = value
                textSize = size.toFloat()
                setTextColor(color)
                if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
                setLineSpacing(dp(3).toFloat(), 1.15f)
                setPadding(0, dp(4), 0, dp(4))
            })
        }
        fun card(title: String): LinearLayout {
            val box = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = rounded(Color.WHITE)
                setPadding(dp(16), dp(12), dp(16), dp(16))
                label(title, 17, ink, true)
            }
            panel.addView(box, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(12) })
            return box
        }
        fun LinearLayout.action(value: String, primary: Boolean = false, click: () -> Unit) {
            addView(Button(this@PrinterSetup).apply {
                isAllCaps = false
                text = value
                textSize = 15f
                setPadding(dp(12), dp(12), dp(12), dp(12))
                minHeight = dp(52)
                setTextColor(if (primary) Color.WHITE else brand)
                background = rounded(if (primary) brand else tint)
                stateListAnimator = null
                setOnClickListener { click() }
            }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(8) })
        }
        fun settings(key: String) {
            val intent = Intent(key)
            if (key == Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                intent.data = android.net.Uri.parse("package:$packageName")
            runCatching { startActivity(intent) }.onFailure {
                Toast.makeText(this, "ဖုန်း Settings ထဲမှာ ဖွင့်ပေးပါ", Toast.LENGTH_LONG).show()
            }
        }
        panel.label("EasyPOS   /   Bluetooth", 14, brand, true)
        panel.label("ဘောင်ချာစက် ချိတ်မယ်", 22, ink, true)
        busy?.let { message ->
            val progress = card(message)
            progress.addView(ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                isIndeterminate = true
            })
            progress.label("ခဏစောင့်ပေးပါ။ စက်ကို ဖုန်းအနီးမှာ ထားပါ။")
            return
        }
        notice?.let {
            panel.label(it, 15, if (failed) brand else Color.rgb(0,115,80), true)
        }
        if (!allowed) {
            val first = card("အနီးအနားက စက်တွေကို ရှာဖို့ ခွင့်ပြုပါ")
            first.label("Nearby devices ကို Allow နှိပ်ပါ။")
            first.action("Bluetooth ခွင့်ပြုမယ်", true) {
                requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), 1)
            }
            first.action("ဖုန်း Settings မှာ ခွင့်ပြုမယ်") { settings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS) }
            return
        }
        val adapter = bluetooth
        if (adapter == null) {
            card("ဒီဖုန်းမှာ Bluetooth မတွေ့ပါ။")
            return
        }
        if (!runCatching { adapter.isEnabled }.getOrDefault(false)) {
            val first = card("Bluetooth ပိတ်ထားပါတယ်")
            first.label("ဖုန်းရဲ့ Bluetooth ကို ဖွင့်ပြီး ဒီကို ပြန်လာပါ။")
            first.action("Bluetooth ဖွင့်မယ်", true) { settings(Settings.ACTION_BLUETOOTH_SETTINGS) }
            return
        }
        val saved = preferences.getString("address", null)
        val devices = runCatching {
            adapter.bondedDevices.map { it.address to (it.name?.takeIf(String::isNotBlank) ?: "Bluetooth") }
                .sortedWith(compareBy({ it.first != saved }, { !PrinterChoice.likely(it.second) }, { it.second }))
        }.getOrDefault(emptyList())
        val selected = devices.find { it.first == saved }
        fun LinearLayout.forget() {
            action("မှတ်ထားတဲ့စက် ဖယ်မယ်") {
                android.app.AlertDialog.Builder(this@PrinterSetup)
                    .setMessage("EasyPOS မှာ ရွေးထားတဲ့စက်ကို ဖယ်မလား။ ဖုန်းရဲ့ Bluetooth မှာ တွဲထားတာ မပျက်ပါ။")
                    .setNegativeButton("မဖယ်တော့ပါ", null)
                    .setPositiveButton("ဖယ်မယ်") { _, _ ->
                        preferences.edit().remove("address").remove("printerName").apply()
                        notice = null
                        picking = false
                        render()
                    }.show()
            }
        }
        if (selected == null || picking) {
            val list = card(if (devices.isEmpty()) "စက်အသစ် ချိတ်မယ်" else "ဘောင်ချာစက်ကို နှိပ်ပြီး ချိတ်ပါ")
            list.label(if (devices.isEmpty()) "စက်ကို မီးဖွင့်ပါ။ အောက်က ခလုတ်ကို နှိပ်ပြီး ဖုန်းထဲမှာ စက်နာမည်ကို ရွေးပါ။"
                else "ချိတ်လို့ရမှ စက်ကို မှတ်ထားပါမယ်။ စက္ကူ မထွက်သေးပါ။")
            if (selected != null) list.action("မူလစက်ကို ဆက်သုံးမယ်") {
                picking = false
                notice = null
                render()
            }
            list.action("စက်အသစ် တွဲမယ်  ·  Pair", devices.isEmpty()) { settings(Settings.ACTION_BLUETOOTH_SETTINGS) }
            for ((address, name) in devices) {
                val tag = if (address == saved) "✓  " else ""
                list.action("$tag$name\n••:${address.takeLast(5)}", PrinterChoice.likely(name)) {
                    checkPrinter(address, name)
                }
            }
            if (saved != null) list.forget()
            list.action("စာရင်း ပြန်စစ်မယ်") { notice = null; render() }
            return
        }
        val box = card(selected.second)
        box.label("Bluetooth   ·   ••:${selected.first.takeLast(5)}")
        box.action("စက္ကူ တစ်ရွက် စမ်းထုတ်မယ်", true) {
            checkPrinter(selected.first, selected.second, sample = true)
        }
        box.action("ချိတ်ဆက်မှု စစ်မယ်") { checkPrinter(selected.first, selected.second) }
        box.action("တခြားစက် ရွေးမယ်") { picking = true; notice = null; render() }

        val serviceEnabled = if (Build.VERSION.SDK_INT >= 33) runCatching {
            getSystemService(android.print.PrintManager::class.java).isPrintServiceEnabled(
                android.content.ComponentName(this, ReceiptService::class.java)
            )
        }.getOrNull() else null
        val third = card(if (serviceEnabled == true) "✓  EasyPOS Bluetooth ဖွင့်ထားပါတယ်" else "အရောင်းဘောင်ချာ ထုတ်ဖို့")
        if (serviceEnabled != true) {
            third.label("Printing ထဲမှာ EasyPOS Bluetooth ကို On လုပ်ပါ။ ပြီးရင် ဒီကို ပြန်လာပါ။")
            third.action("Printing ထဲသွားမယ်", serviceEnabled == false) { settings(Settings.ACTION_PRINT_SETTINGS) }
        }
        third.addView(CheckBox(this).apply {
            text = "စာပြတ်ရင် ဖြည်းဖြည်း ထုတ်မယ်"
            setTextColor(ink)
            minHeight = dp(48)
            isChecked = preferences.getBoolean("slow", false)
            setOnCheckedChangeListener { _, value -> preferences.edit().putBoolean("slow", value).apply() }
        })
        third.label("ဘောင်ချာထုတ်တဲ့အခါ စက်နာမည်နဲ့ စက္ကူအရွယ် 58mm / 80mm ကို ရွေးပါ။")
        third.action("ပြီးပါပြီ  ·  ပြန်သွားမယ်") { finish() }
    }
}

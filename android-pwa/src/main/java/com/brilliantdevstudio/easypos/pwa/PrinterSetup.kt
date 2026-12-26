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
        val first = card("၁   Bluetooth ဖွင့်မယ်")
        if (!allowed) {
            first.label("စက်စာရင်း ကြည့်ဖို့ Nearby devices ကို Allow နှိပ်ပါ။")
            first.action("ခွင့်ပြုမယ်", true) {
                requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), 1)
            }
            first.action("ခွင့်ပြုချက် ပြန်ပြင်မယ်") { settings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS) }
            return
        }
        val adapter = bluetooth
        if (adapter == null) {
            first.label("ဒီဖုန်းမှာ Bluetooth မတွေ့ပါ။")
            return
        }
        val enabled = runCatching { adapter.isEnabled }.getOrDefault(false)
        first.label(if (enabled) "✓  Bluetooth ဖွင့်ထားပါတယ်" else "ဖုန်းရဲ့ Bluetooth ကို ဖွင့်ပြီး ဒီကို ပြန်လာပါ။", 15, if (enabled) Color.rgb(0,115,80) else muted)
        first.action(if (enabled) "စက်အသစ် ချိတ်မယ်  ·  Pair" else "Bluetooth ဖွင့်မယ်", !enabled) {
            settings(Settings.ACTION_BLUETOOTH_SETTINGS)
        }
        if (!enabled) return
        val saved = preferences.getString("address", null)
        val devices = runCatching {
            adapter.bondedDevices.sortedBy { it.name.orEmpty() }.map { it.address to (it.name ?: "Bluetooth") }
        }.getOrDefault(emptyList())
        val selected = devices.find { it.first == saved }
        val second = card("၂   ဘောင်ချာစက် ရွေးမယ်")
        if (selected == null) {
            second.label(if (devices.isEmpty()) "စက်ကို မီးဖွင့်ပြီး အပေါ်က Pair ကို နှိပ်ပါ။ ဖုန်းထဲမှာ စက်နာမည် ရွေးပြီး ပြန်လာပါ။"
                else "ဖုန်းနဲ့ ချိတ်ဖူးတဲ့ စက်တွေပါ။ ဘောင်ချာစက်ပေါ်က နာမည် သို့မဟုတ် လိပ်စာနဲ့ တိုက်စစ်ပြီး ရွေးပါ။")
            for ((address, name) in devices) {
                second.action("$name\n$address") {
                    preferences.edit().putString("address", address).putString("printerName", name).apply()
                    render()
                }
            }
            second.action("စာရင်း ပြန်စစ်မယ်") { render() }
            return
        }
        second.label("✓  ရွေးထားတဲ့စက်  ·  ${selected.second}", 16, brand, true)
        second.label(selected.first)
        second.action("တခြားစက် ရွေးမယ်") {
            preferences.edit().remove("address").remove("printerName").apply()
            render()
        }
        val third = card("၃   ပုံနှိပ်ခွင့် ဖွင့်မယ်")
        third.label("Printing ထဲမှာ EasyPOS Bluetooth ကို ရွေးပြီး On လုပ်ပါ။ ဖွင့်ပြီးသားဆိုရင် စမ်းထုတ်နိုင်ပါပြီ။")
        third.action("Printing ထဲသွားမယ်", true) { settings(Settings.ACTION_PRINT_SETTINGS) }
        third.addView(CheckBox(this).apply {
            text = "စာပြတ်ရင် ဖြည်းဖြည်း ထုတ်မယ်"
            setTextColor(ink)
            minHeight = dp(48)
            isChecked = preferences.getBoolean("slow", false)
            setOnCheckedChangeListener { _, value -> preferences.edit().putBoolean("slow", value).apply() }
        })
        third.label("ပြန်ရောက်ရင် 58mm / 80mm ရွေးပြီး Test Print နှိပ်ပါ။")
        third.action("ပြီးပါပြီ  ·  ပြန်သွားမယ်") { finish() }
    }
}

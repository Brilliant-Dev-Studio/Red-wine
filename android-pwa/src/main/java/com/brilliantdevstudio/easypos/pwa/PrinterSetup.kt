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
        val pad = (20 * resources.displayMetrics.density).toInt()
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
        }
        setContentView(ScrollView(this).apply { addView(panel) })
        fun label(value: String, size: Float = 16f) {
            panel.addView(TextView(this).apply {
                text = value
                textSize = size
                setTextColor(Color.rgb(52, 14, 34))
                setPadding(0, pad, 0, pad / 2)
            })
        }
        fun action(value: String, click: () -> Unit) {
            panel.addView(Button(this).apply {
                text = value
                isAllCaps = false
                setOnClickListener { click() }
            }, MATCH_PARENT, WRAP_CONTENT)
        }
        fun settings(key: String) {
            try { startActivity(Intent(key)) }
            catch (_: android.content.ActivityNotFoundException) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
        }
        label("EasyPOS · Bluetooth ESC/POS", 22f)
        if (!allowed) {
            label("Printer ရွေးဖို့ Nearby devices ခွင့်ပြုပါ။")
            action("Bluetooth ခွင့်ပြုမယ်") { requestPermissions(arrayOf(Manifest.permission.BLUETOOTH_CONNECT), 1) }
            action("App permissions") {
                startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:$packageName")))
            }
            return
        }
        label("၁။ Bluetooth Settings မှာ printer ကို Pair လုပ်ပြီး ဒီမှာ ရွေးပါ။")
        action("Bluetooth Settings") { settings(Settings.ACTION_BLUETOOTH_SETTINGS) }
        val selected = preferences.getString("address", null)
        val paired = runCatching { bluetooth?.bondedDevices.orEmpty().sortedBy { it.name } }.getOrDefault(emptyList())
        if (paired.isEmpty()) label("Bluetooth ဖွင့်ပြီး printer ကို ချိတ်ပါ။")
        for (device in paired) {
            val mark = if (device.address == selected) "✓ " else ""
            action("$mark${device.name ?: "Bluetooth"}\n${device.address}") {
                preferences.edit().putString("address", device.address).apply()
                render()
            }
        }
        if (selected != null) action("Printer ရွေးထားတာ ဖယ်မယ်") {
            preferences.edit().remove("address").apply()
            render()
        }
        panel.addView(CheckBox(this).apply {
            text = "Compatibility mode · စာပြတ်ရင် ဖွင့်ပါ"
            isChecked = preferences.getBoolean("slow", false)
            setOnCheckedChangeListener { _, value -> preferences.edit().putBoolean("slow", value).apply() }
        })
        label("၂။ Printing ထဲက EasyPOS Bluetooth ကို ဖွင့်ပါ။ ပြီးရင် ဘောင်ချာမှာ Print နှိပ်ပြီး printer နဲ့ 58mm / 80mm ကို ရွေးပါ။")
        action("Printing Settings") { settings(Settings.ACTION_PRINT_SETTINGS) }
        action("ပြီးပါပြီ") { finish() }
    }
}

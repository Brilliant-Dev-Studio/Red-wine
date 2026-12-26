package com.brilliantdevstudio.easypos.pwa

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.print.PrintManager
import android.util.Base64
import android.view.View
import android.webkit.*
import android.widget.*
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

private const val SITE = "https://www.easy-pos-system.com"
private const val SETUP = "intent://setup#Intent;scheme=easyposprinter;package=com.brilliantdevstudio.easypos.pwa;end"

class ShopActivity : Activity() {
    private lateinit var shop: WebView
    private var upload: ValueCallback<Array<Uri>>? = null
    private var download: ByteArray? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val root = FrameLayout(this).apply { fitsSystemWindows = true }
        setContentView(root)
        val loading = ProgressBar(this)
        val retry = Button(this).apply {
            text = "အင်တာနက် စစ်ပြီး ပြန်ဖွင့်မယ်"
            visibility = View.GONE
            setOnClickListener { shop.reload() }
        }
        shop = WebView(this)
        root.addView(shop)
        for (item in listOf(loading, retry)) root.addView(item, FrameLayout.LayoutParams(-2,-2,17))
        shop.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            userAgentString += " EasyPOSAndroid/1.2.1"
        }
        shop.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                val uri = request.url
                if (uri.scheme == "https" && uri.encodedAuthority == "www.easy-pos-system.com") return false
                if (uri.toString() == SETUP) startActivity(Intent(this@ShopActivity, PrinterSetup::class.java))
                else if (uri.scheme in listOf("https","http","tel","mailto","viber"))
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                return true
            }
            override fun onPageStarted(view: WebView, url: String, icon: Bitmap?) {
                loading.visibility = View.VISIBLE
                retry.visibility = View.GONE
                view.visibility = View.VISIBLE
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    view.visibility = View.INVISIBLE
                    loading.visibility = View.GONE
                    retry.visibility = View.VISIBLE
                    retry.setOnClickListener { view.loadUrl(request.url.toString()) }
                }
            }
            override fun onPageFinished(view: WebView, url: String) {
                loading.visibility = View.GONE
                if (url.startsWith("$SITE/")) view.evaluateJavascript(HOOK, null)
            }
        }
        shop.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                upload?.onReceiveValue(null)
                upload = callback
                runCatching { startActivityForResult(params.createIntent(), 1) }
                    .onFailure { callback.onReceiveValue(null); upload = null }
                return true
            }
        }
        val origins = setOf(SITE)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(shop, "EasyPOSPrinter", origins) { _, message, _, main, reply ->
                if (main && message.data == "status") reply.postMessage(printerStatus().toString())
            }
            WebViewCompat.addWebMessageListener(shop, "EasyPOSHost", origins) { view, message, _, main, _ ->
                if (main) {
                    val data = message.data.orEmpty()
                    if (data == "print") {
                        getSystemService(PrintManager::class.java).print("EasyPOS", view.createPrintDocumentAdapter("EasyPOS"), null)
                    } else if (download == null) save(data)
                }
            }
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
                WebViewCompat.addDocumentStartJavaScript(shop, HOOK, origins)
        }
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT
            ) { navigateBack() }
        }
        shop.loadUrl("$SITE/app")
    }

    override fun onResume() {
        super.onResume()
        // Returning from setup does not reload the current web route.
        if (shop.url?.startsWith("$SITE/") == true) {
            shop.evaluateJavascript("window.dispatchEvent(new Event('easypos-printer-refresh'))", null)
        }
    }

    @SuppressLint("MissingPermission")
    private fun printerStatus(): JSONObject {
        val address = preferences.getString("address", null) ?: return JSONObject()
        val result = JSONObject().put("suffix", address.takeLast(5))
            .put("name", preferences.getString("printerName", null) ?: "Bluetooth Printer")
        if (!allowed) return result.put("state", "permission")
        return try {
            val adapter = bluetooth
            if (adapter == null || !adapter.isEnabled) return result.put("state", "off")
            val paired = adapter.bondedDevices.find { it.address == address }
                ?: return result.put("state", "unpaired")
            paired.name?.takeIf { it.isNotBlank() }?.let { result.put("name", it) }
            // The print service opens an SPP socket only for the duration of a job.
            result.put("state", "paired")
        } catch (_: SecurityException) {
            result.put("state", "permission")
        }
    }

    private fun save(data: String) {
        runCatching {
            require(data.length < 24 * 1024 * 1024)
            val json = JSONObject(data)
            val name = json.getString("name").substringAfterLast('/').take(150)
            val mime = when (name.substringAfterLast('.').lowercase()) {
                "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                "csv" -> "text/csv"
                "png" -> "image/png"
                "jpg","jpeg" -> "image/jpeg"
                "pdf" -> "application/pdf"
                else -> error("Unsupported file")
            }
            download = Base64.decode(json.getString("body"), Base64.DEFAULT)
            startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = mime
                putExtra(Intent.EXTRA_TITLE, name)
            }, 2)
        }.onFailure { download = null; failed() }
    }

    private fun failed() = Toast.makeText(this, "ဖိုင် သိမ်းမရပါ", Toast.LENGTH_LONG).show()

    @Deprecated("Activity result")
    override fun onActivityResult(request: Int, result: Int, intent: Intent?) {
        super.onActivityResult(request, result, intent)
        if (request == 1) {
            val files = WebChromeClient.FileChooserParams.parseResult(result, intent)
            upload?.onReceiveValue(files?.filter { it.scheme == "content" }?.toTypedArray())
            upload = null
        } else if (request == 2) {
            val bytes = download ?: return
            download = null
            val dest = intent?.data ?: return
            if (result == RESULT_OK) Thread {
                runCatching { checkNotNull(contentResolver.openOutputStream(dest)).use { it.write(bytes) } }
                    .onFailure { runOnUiThread { failed() } }
            }.start()
        }
    }

    // Only API 24–32 uses this fallback. API 33+ registers OnBackInvokedCallback above.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Back navigation")
    override fun onBackPressed() = navigateBack()

    private fun navigateBack() {
        if (shop.canGoBack()) shop.goBack() else finish()
    }

    override fun onDestroy() {
        upload?.onReceiveValue(null)
        (shop.parent as? FrameLayout)?.removeView(shop)
        shop.destroy()
        super.onDestroy()
    }

    companion object {
        private const val HOOK = """
          (() => {
            if (window.top !== window || window.epReady) return;
            if (!window.EasyPOSHost) {
              window.print = () => alert('Android System WebView ကို update လုပ်ပါ။');
              return;
            }
            window.epReady = true;
            window.print = () => EasyPOSHost.postMessage('print');
            const click = HTMLAnchorElement.prototype.click;
            HTMLAnchorElement.prototype.click = async function() {
              const a = this;
              if (!a.download || !a.href.startsWith('blob:')) return click.call(a);
              try {
                const blob = await (await fetch(a.href)).blob();
                if (blob.size >= 17 * 1024 * 1024) throw Error();
                const reader = new FileReader();
                reader.onload = () => EasyPOSHost.postMessage(JSON.stringify({name:a.download,body:reader.result.split(',')[1]}));
                reader.readAsDataURL(blob);
              } catch { alert('ဖိုင် သိမ်းမရပါ'); }
            };
          })();
        """
    }
}

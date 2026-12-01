package app.froggyquotes

import android.content.Context
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.IOException

/**
 * Serves the ink engine to the WebView from inside the app (nothing is downloaded):
 *   https://appassets.androidplatform.net/web/<file>   → assets/web/<file>
 *   …/web/video.json                                   → the video being made (lang, text, author, mood)
 *   …/web/voice/<n>.wav and voice/dur.json             → the phone's recorded voice, from the cache
 */
class AssetClient(
    private val ctx: Context,
    private val config: () -> String,
    private val voiceDir: File,
) : WebViewClient() {

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val BASE = "https://$HOST/web/index.html"
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url
        if (url.host != HOST) return notFound()
        val path = url.path ?: return notFound()
        if (!path.startsWith("/web/")) return notFound()
        val rel = path.removePrefix("/web/")
        return try {
            when {
                rel == "video.json" -> WebResourceResponse("application/json", "utf-8", ByteArrayInputStream(config().toByteArray()))
                rel.startsWith("voice/") -> {
                    val f = File(voiceDir, rel.removePrefix("voice/"))
                    if (f.isFile && f.canonicalPath.startsWith(voiceDir.canonicalPath)) WebResourceResponse(mime(rel), null, FileInputStream(f))
                    else notFound()
                }
                rel.contains("..") -> notFound()
                else -> WebResourceResponse(mime(rel), if (isText(rel)) "utf-8" else null, ctx.assets.open("web/$rel"))
            }
        } catch (e: IOException) {
            notFound()
        }
    }

    // the page never navigates anywhere else
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun isText(p: String) = p.endsWith(".html") || p.endsWith(".js") || p.endsWith(".mjs") || p.endsWith(".json") || p.endsWith(".txt")

    private fun mime(p: String) = when (p.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"
        "js", "mjs" -> "text/javascript"
        "json" -> "application/json"
        "ttf" -> "font/ttf"
        "m4a" -> "audio/mp4"
        "wav" -> "audio/wav"
        "webp" -> "image/webp"
        "png" -> "image/png"
        "txt" -> "text/plain"
        else -> "application/octet-stream"
    }
}

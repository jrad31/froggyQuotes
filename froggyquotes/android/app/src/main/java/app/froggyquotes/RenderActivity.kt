package app.froggyquotes

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.util.Base64
import android.util.Log
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.progressindicator.LinearProgressIndicator
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.concurrent.thread

/**
 * Makes the video on the phone: the ink engine runs in a WebView (you watch the frog being painted),
 * the page encodes the frames and mixes the sound, and Android assembles the final MP4.
 * With a voice: first a layout pass (the lines as they'll be written), then the phone reads them aloud, then the render.
 */
class RenderActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var progress: LinearProgressIndicator
    private lateinit var status: TextView
    private lateinit var config: String
    private lateinit var voiceDir: File
    private lateinit var videoOnly: File
    private var lang = "ar"
    private val pcm = ByteArrayOutputStream()
    private var sampleRate = 48000
    private var channels = 2
    private var videoOut: FileOutputStream? = null
    @Volatile private var closed = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_render)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = findViewById(R.id.web)
        progress = findViewById(R.id.progress)
        status = findViewById(R.id.status)

        config = intent.getStringExtra("config") ?: run { finish(); return }
        lang = JSONObject(config).optString("lang", "ar")
        val wantVoice = intent.getBooleanExtra("voice", false)
        voiceDir = File(cacheDir, "voice").apply { deleteRecursively() }
        videoOnly = File(cacheDir, "video_only.mp4").apply { delete() }

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webViewClient = AssetClient(this, { config }, voiceDir)
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean { Log.d("Froggy", "${m.message()} (${m.sourceId()}:${m.lineNumber()})"); return true }
        }
        web.addJavascriptInterface(Bridge(), "Android")

        if (wantVoice) { status.setText(R.string.status_layout); web.loadUrl(AssetClient.BASE + "?phase=layout") }
        else startRender()
    }

    private fun startRender() = runOnUiThread {
        if (closed) return@runOnUiThread
        status.setText(R.string.status_audio)
        web.loadUrl(AssetClient.BASE + "?phase=render")
    }

    private fun fail(msg: String) = runOnUiThread {
        if (closed) return@runOnUiThread
        Log.e("Froggy", msg)
        AlertDialog.Builder(this).setTitle(R.string.err_render).setMessage(msg.take(800))
            .setPositiveButton(R.string.ok) { _, _ -> finish() }.setCancelable(false).show()
    }

    private fun newVideoFile(): File {
        val dir = File(filesDir, "videos").apply { mkdirs() }
        dir.listFiles()?.sortedByDescending { it.lastModified() }?.drop(9)?.forEach { it.delete() }   // keep the last ten
        return File(dir, "FroggyQuotes_" + SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date()) + ".mp4")
    }

    override fun onDestroy() {
        closed = true
        web.removeJavascriptInterface("Android")
        web.destroy()
        super.onDestroy()
    }

    /** Called by app.js (on the WebView's JavaBridge thread). */
    inner class Bridge {
        @JavascriptInterface fun onLayout(json: String) {
            thread {
                val arr = JSONArray(json)
                val lines = (0 until arr.length()).map { arr.getJSONObject(it).let { o -> o.getInt("i") to o.getString("text") } }
                runOnUiThread { status.setText(R.string.status_voice) }
                val ok = try { VoiceMaker(this@RenderActivity).make(lang, lines, voiceDir); true }
                         catch (e: Exception) { Log.w("Froggy", "voice: $e"); false }
                if (!ok) {
                    voiceDir.deleteRecursively()
                    runOnUiThread { Toast.makeText(this@RenderActivity, R.string.voice_missing, Toast.LENGTH_LONG).show() }
                }
                startRender()
            }
        }

        @JavascriptInterface fun onProgress(f: Double) = runOnUiThread {
            progress.setProgressCompat((f * 100).toInt().coerceIn(0, 100), true)
            if (f > 0 && f < 1) status.setText(R.string.status_video)
        }

        @JavascriptInterface fun onStatus(s: String) { Log.d("Froggy", "status: $s"); if (s == "saving") runOnUiThread { status.setText(R.string.status_saving) } }

        @JavascriptInterface fun onAudioChunk(b64: String) { synchronized(pcm) { pcm.write(Base64.decode(b64, Base64.DEFAULT)) } }

        @JavascriptInterface fun onAudioDone(sr: Int, ch: Int) { sampleRate = sr; channels = ch }

        @JavascriptInterface fun onVideoChunk(b64: String) {
            val out = videoOut ?: FileOutputStream(videoOnly).also { videoOut = it }
            out.write(Base64.decode(b64, Base64.DEFAULT))
        }

        @JavascriptInterface fun onVideoDone() {
            videoOut?.close(); videoOut = null
            thread {
                try {
                    val out = newVideoFile()
                    Mp4Audio.merge(videoOnly, synchronized(pcm) { pcm.toByteArray() }, sampleRate, channels, out)
                    videoOnly.delete()
                    runOnUiThread {
                        if (!closed) { startActivity(Intent(this@RenderActivity, ResultActivity::class.java).putExtra("path", out.absolutePath)); finish() }
                    }
                } catch (e: Exception) { fail("merge: $e") }
            }
        }

        @JavascriptInterface fun onError(msg: String) = fail(msg)
    }
}

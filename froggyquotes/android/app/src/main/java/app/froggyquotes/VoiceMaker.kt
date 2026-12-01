package app.froggyquotes

import android.content.Context
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONObject
import java.io.File
import java.io.RandomAccessFile
import java.util.Locale
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Reads each line aloud with the phone's own text-to-speech (free, offline once the language is installed)
 * into <dir>/<n>.wav, and writes <dir>/dur.json = {"n": seconds}: the page writes each line as long as it is spoken.
 * Call from a background thread.
 */
class VoiceMaker(private val ctx: Context) {
    class Missing(msg: String) : Exception(msg)

    fun make(lang: String, lines: List<Pair<Int, String>>, dir: File): Map<Int, Double> {
        dir.mkdirs()
        val ready = CountDownLatch(1)
        var status = TextToSpeech.ERROR
        val tts = TextToSpeech(ctx.applicationContext) { s -> status = s; ready.countDown() }
        try {
            if (!ready.await(15, TimeUnit.SECONDS) || status != TextToSpeech.SUCCESS) throw Missing("no text-to-speech engine")
            val locale = when (lang) { "ar" -> Locale.forLanguageTag("ar"); "fr" -> Locale.FRENCH; else -> Locale.UK }
            val r = tts.setLanguage(locale)
            if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) throw Missing("no $lang voice")
            tts.setSpeechRate(0.92f)
            val durs = LinkedHashMap<Int, Double>()
            for ((i, text) in lines) {
                val f = File(dir, "$i.wav")
                val done = CountDownLatch(1)
                var ok = false
                tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(id: String?) {}
                    override fun onDone(id: String?) { ok = true; done.countDown() }
                    @Deprecated("Deprecated in Java") override fun onError(id: String?) { done.countDown() }
                    override fun onError(id: String?, errorCode: Int) { done.countDown() }
                })
                tts.synthesizeToFile(text, Bundle(), f, "line$i")
                done.await(60, TimeUnit.SECONDS)
                if (ok && f.length() > 44) wavSeconds(f)?.let { durs[i] = it }
            }
            if (durs.isEmpty()) throw Missing("the voice produced nothing")
            val json = JSONObject(); durs.forEach { (k, v) -> json.put(k.toString(), v) }
            File(dir, "dur.json").writeText(json.toString())
            return durs
        } finally {
            tts.shutdown()
        }
    }

    /** Length of a PCM WAV file in seconds (reads the fmt and data chunks). */
    private fun wavSeconds(f: File): Double? = try {
        RandomAccessFile(f, "r").use { r ->
            fun le32(): Long { val b = ByteArray(4); r.readFully(b); return (b[0].toLong() and 0xff) or ((b[1].toLong() and 0xff) shl 8) or ((b[2].toLong() and 0xff) shl 16) or ((b[3].toLong() and 0xff) shl 24) }
            val tag = ByteArray(4)
            r.seek(12)
            var byteRate = 0L; var dataSize = -1L
            while (r.filePointer + 8 <= r.length()) {
                r.readFully(tag); val size = le32(); val id = String(tag, Charsets.US_ASCII)
                if (id == "fmt ") { val start = r.filePointer; r.seek(start + 8); byteRate = le32(); r.seek(start + size) }
                else if (id == "data") { dataSize = if (size == 0L || size == 0xFFFFFFFFL) r.length() - r.filePointer else size; break }
                else r.seek(r.filePointer + size + (size and 1))
            }
            if (byteRate > 0 && dataSize > 0) dataSize.toDouble() / byteRate else null
        }
    } catch (e: Exception) { null }
}

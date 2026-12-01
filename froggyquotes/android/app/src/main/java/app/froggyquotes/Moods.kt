package app.froggyquotes

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory

/** The frog's moods: the same names as the template's MOODS (engine/main.js); each has a thumbnail in assets/thumbs/. */
object Moods {
    val ids = listOf(
        "happy", "peaceful", "lonely", "sad", "celebrating", "thinking", "surprised", "sleepy", "lovely",
        "friends", "facepalm", "shocked", "headwall", "laugh", "laughVs", "wink", "smoke", "dance",
    )

    fun label(ctx: Context, id: String): String {
        val res = ctx.resources.getIdentifier("mood_" + id.lowercase(), "string", ctx.packageName)
        return if (res != 0) ctx.getString(res) else id
    }

    private val thumbs = HashMap<String, Bitmap?>()
    fun thumb(ctx: Context, id: String): Bitmap? = thumbs.getOrPut(id) {
        try { ctx.assets.open("thumbs/$id.webp").use { BitmapFactory.decodeStream(it) } } catch (e: Exception) { null }
    }
}

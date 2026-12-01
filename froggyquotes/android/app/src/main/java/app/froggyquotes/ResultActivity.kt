package app.froggyquotes

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.widget.MediaController
import android.widget.Toast
import android.widget.VideoView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import com.google.android.material.button.MaterialButton
import java.io.File

/**
 * The finished video: plays in a loop; one button per platform hands the MP4 to that app's upload screen
 * (TikTok, YouTube Shorts, Instagram Reels/Stories, Facebook), "More…" opens Android's share sheet, and it can be saved to the gallery.
 */
class ResultActivity : AppCompatActivity() {
    private lateinit var file: File
    private lateinit var uri: Uri

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_result)
        file = File(intent.getStringExtra("path") ?: run { finish(); return })
        uri = FileProvider.getUriForFile(this, "app.froggyquotes.files", file)

        val video = findViewById<VideoView>(R.id.video)
        video.setVideoURI(Uri.fromFile(file))
        video.setMediaController(MediaController(this).also { it.setAnchorView(video) })
        video.setOnPreparedListener { it.isLooping = true; video.start() }

        findViewById<MaterialButton>(R.id.btnTiktok).setOnClickListener { share("TikTok", "com.zhiliaoapp.musically", "com.ss.android.ugc.trill") }
        findViewById<MaterialButton>(R.id.btnYoutube).setOnClickListener { share("YouTube", "com.google.android.youtube") }
        findViewById<MaterialButton>(R.id.btnInstagram).setOnClickListener { share("Instagram", "com.instagram.android") }
        findViewById<MaterialButton>(R.id.btnFacebook).setOnClickListener { share("Facebook", "com.facebook.katana") }
        findViewById<MaterialButton>(R.id.btnMore).setOnClickListener { startActivity(Intent.createChooser(sendIntent(), getString(R.string.share_chooser))) }
        findViewById<MaterialButton>(R.id.btnSave).setOnClickListener { saveToGallery() }
        findViewById<MaterialButton>(R.id.btnAgain).setOnClickListener { finish() }
    }

    private fun sendIntent() = Intent(Intent.ACTION_SEND).apply {
        type = "video/mp4"
        putExtra(Intent.EXTRA_STREAM, uri)
        clipData = ClipData.newRawUri("", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

    private fun installed(pkg: String) = try { packageManager.getPackageInfo(pkg, 0); true } catch (e: PackageManager.NameNotFoundException) { false }

    private fun share(name: String, vararg packages: String) {
        val pkg = packages.firstOrNull { installed(it) }
        if (pkg == null) {
            Toast.makeText(this, getString(R.string.not_installed, name), Toast.LENGTH_SHORT).show()
            startActivity(Intent.createChooser(sendIntent(), getString(R.string.share_chooser)))
            return
        }
        try { startActivity(sendIntent().setPackage(pkg)) }
        catch (e: ActivityNotFoundException) { startActivity(Intent.createChooser(sendIntent(), getString(R.string.share_chooser))) }
    }

    private fun saveToGallery() {
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, file.name)
            put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
            put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/FroggyQuotes")
            put(MediaStore.Video.Media.IS_PENDING, 1)
        }
        val item = contentResolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values) ?: return
        contentResolver.openOutputStream(item)?.use { out -> file.inputStream().use { it.copyTo(out) } }
        values.clear(); values.put(MediaStore.Video.Media.IS_PENDING, 0)
        contentResolver.update(item, values, null, null)
        Toast.makeText(this, R.string.saved_ok, Toast.LENGTH_SHORT).show()
    }
}

package app.froggyquotes

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.switchmaterial.SwitchMaterial
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import org.json.JSONObject
import java.util.Locale

/** The form: language, the quote (one typed line = one line in the video), author, the frog's mood, voice on/off. */
class MainActivity : AppCompatActivity() {
    private var mood = "happy"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        val prefs = getSharedPreferences("froggy", MODE_PRIVATE)

        val langGroup = findViewById<MaterialButtonToggleGroup>(R.id.langGroup)
        val quoteLayout = findViewById<TextInputLayout>(R.id.quoteLayout)
        val quote = findViewById<TextInputEditText>(R.id.quoteText)
        val author = findViewById<TextInputEditText>(R.id.authorText)
        val voice = findViewById<SwitchMaterial>(R.id.voiceSwitch)
        val grid = findViewById<RecyclerView>(R.id.moodGrid)

        val phoneLang = when (Locale.getDefault().language) { "ar" -> "ar"; "fr" -> "fr"; else -> "en" }
        langGroup.check(when (prefs.getString("lang", phoneLang)) { "fr" -> R.id.btnFr; "en" -> R.id.btnEn; else -> R.id.btnAr })
        quote.setText(prefs.getString("text", ""))
        author.setText(prefs.getString("author", ""))
        voice.isChecked = prefs.getBoolean("voice", false)
        mood = prefs.getString("mood", "happy").takeIf { it in Moods.ids } ?: "happy"

        grid.layoutManager = GridLayoutManager(this, 3)
        grid.adapter = MoodAdapter(this, mood) { mood = it }

        findViewById<MaterialButton>(R.id.btnCreate).setOnClickListener {
            val text = quote.text?.toString().orEmpty()
            val lines = text.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
            if (lines.isEmpty()) { quoteLayout.error = getString(R.string.err_empty); return@setOnClickListener }
            quoteLayout.error = null
            val lang = when (langGroup.checkedButtonId) { R.id.btnFr -> "fr"; R.id.btnEn -> "en"; else -> "ar" }
            val who = author.text?.toString()?.trim().orEmpty()
            prefs.edit().putString("lang", lang).putString("text", text).putString("author", who)
                .putBoolean("voice", voice.isChecked).putString("mood", mood).apply()
            // "text" with \n: the page keeps each typed line and wraps the long ones to the page width
            val cfg = JSONObject().put("lang", lang).put("text", lines.joinToString("\n")).put("mood", mood)
            if (who.isNotEmpty()) cfg.put("author", who)
            startActivity(
                Intent(this, RenderActivity::class.java)
                    .putExtra("config", cfg.toString())
                    .putExtra("voice", voice.isChecked)
            )
        }
    }
}

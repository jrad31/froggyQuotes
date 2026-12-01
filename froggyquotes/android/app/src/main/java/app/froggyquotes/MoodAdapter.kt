package app.froggyquotes

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.card.MaterialCardView

/** The mood picker: a grid of thumbnails, the chosen one outlined in vermilion. */
class MoodAdapter(
    private val ctx: Context,
    private var selected: String,
    private val onPick: (String) -> Unit,
) : RecyclerView.Adapter<MoodAdapter.Holder>() {

    class Holder(v: View) : RecyclerView.ViewHolder(v) {
        val card: MaterialCardView = v.findViewById(R.id.card)
        val thumb: ImageView = v.findViewById(R.id.thumb)
        val name: TextView = v.findViewById(R.id.name)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(LayoutInflater.from(ctx).inflate(R.layout.item_mood, parent, false))

    override fun getItemCount() = Moods.ids.size

    override fun onBindViewHolder(h: Holder, position: Int) {
        val id = Moods.ids[position]
        h.thumb.setImageBitmap(Moods.thumb(ctx, id))
        h.name.text = Moods.label(ctx, id)
        h.card.strokeWidth = if (id == selected) (3 * ctx.resources.displayMetrics.density).toInt() else 0
        h.card.setOnClickListener {
            val old = Moods.ids.indexOf(selected)
            selected = id
            notifyItemChanged(old); notifyItemChanged(position)
            onPick(id)
        }
    }
}

package fr.neodrive.studio.shell

import android.content.Context
import android.graphics.Typeface
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import fr.neodrive.studio.R

/** Accueil en tuiles (2 colonnes) construit à partir de Shell.GROUPS. Réutilisable pour d'autres applis (autre configuration). */
object Home {
    data class Action(val icon: String, val title: String, val text: String, val run: () -> Unit)

    fun build(ctx: Context, box: LinearLayout, title: String, subtitle: String, actions: List<Action>, groups: List<Group>, onTile: (Tile) -> Unit) {
        box.removeAllViews()
        fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), ctx.resources.displayMetrics).toInt()
        fun text(s: String, sp: Float, color: Int, bold: Boolean = false) = TextView(ctx).apply {
            text = s; setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); setTextColor(ctx.getColor(color)); if (bold) setTypeface(typeface, Typeface.BOLD)
        }
        box.addView(text(title, 26f, R.color.ink, true))
        box.addView(text(subtitle, 14f, R.color.muted))

        fun card(icon: String, t: String, d: String, accent: Boolean, click: () -> Unit) = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundResource(if (accent) R.drawable.bg_pick else R.drawable.bg_card)
            setPadding(dp(12), dp(10), dp(12), dp(12))
            isClickable = true; isFocusable = true
            foreground = ctx.getDrawable(android.R.drawable.list_selector_background)
            setOnClickListener { click() }
            addView(text(icon, 22f, R.color.ink))
            addView(text(t, 15f, R.color.ink, true).apply { setPadding(0, dp(4), 0, 0) })
            addView(text(d, 12.5f, R.color.muted).apply { maxLines = 3 })
        }
        fun grid(cards: List<View>) {
            cards.chunked(2).forEach { row ->
                val line = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
                row.forEachIndexed { k, v ->
                    line.addView(v, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply { if (k == 1) leftMargin = dp(10) })
                }
                if (row.size == 1) line.addView(View(ctx), LinearLayout.LayoutParams(0, 1, 1f).apply { leftMargin = dp(10) })
                box.addView(line, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) })
            }
        }
        fun section(s: String) = box.addView(text(s, 13f, R.color.muted, true).apply { isAllCaps = true; setPadding(0, dp(20), 0, 0); gravity = Gravity.START })

        if (actions.isNotEmpty()) { section("Actions rapides"); grid(actions.map { a -> card(a.icon, a.title, a.text, true, a.run) }) }
        for (g in groups) { section(g.title); grid(g.tiles.map { t -> card(t.icon, t.title, t.text, false) { onTile(t) } }) }
    }
}

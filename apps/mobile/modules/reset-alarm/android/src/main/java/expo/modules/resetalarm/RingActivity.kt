package expo.modules.resetalarm

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextClock
import android.widget.TextView
import java.lang.ref.WeakReference

/** The full screen shown over the lock screen while an alarm rings. */
class RingActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    AlarmService.screen = WeakReference(this)
    render()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    render()
  }

  // Only the three buttons close it.
  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {}

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  private fun words(value: String, size: Float, tint: Int, bold: Boolean = false) = TextView(this).apply {
    text = value
    textSize = size
    setTextColor(tint)
    gravity = Gravity.CENTER
    if (bold) typeface = Typeface.DEFAULT_BOLD
  }

  private fun button(label: String, fill: Int, tint: Int, onPress: () -> Unit) = words(label, 18f, tint, true).apply {
    background = GradientDrawable().apply {
      setColor(fill)
      cornerRadius = dp(18).toFloat()
    }
    setPadding(dp(20), dp(20), dp(20), dp(20))
    isClickable = true
    isFocusable = true
    setOnClickListener { onPress() }
  }

  private fun answer(alarm: Alarm, action: String) {
    startService(
      Intent(this, AlarmService::class.java)
        .setAction(AlarmService.ACTION_ANSWER)
        .putExtra(AlarmService.EXTRA_KEY, alarm.key)
        .putExtra(AlarmService.EXTRA_ACTION, action)
    )
  }

  fun render() {
    val alarm = AlarmService.ringing.firstOrNull()
    if (alarm == null) {
      finish()
      return
    }
    val page = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#1F1F1F"))
      setPadding(dp(28), dp(48), dp(28), dp(48))
    }
    fun add(view: View, top: Int) {
      val size = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      size.topMargin = dp(top)
      page.addView(view, size)
    }
    val grey = Color.parseColor("#B8B8B4")
    add(TextClock(this).apply {
      textSize = 68f
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER
    }, 0)
    add(words(alarm.title, 26f, Color.WHITE, true), 12)
    add(words(alarm.body, 15f, grey), 8)
    add(button(alarm.confirm, Color.WHITE, Color.parseColor("#1F1F1F")) { answer(alarm, "confirm") }, 56)
    add(button("Snooze ${alarm.snoozeMin} min", Color.parseColor("#3A3A3A"), Color.WHITE) { answer(alarm, "snooze") }, 14)
    add(button("Skip", Color.TRANSPARENT, grey) { answer(alarm, "skip") }, 14)
    setContentView(page)
  }
}

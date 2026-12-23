package expo.modules.resetsteps

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.TextView

/** Shown when the person asks Android why RE:SET wants their steps. */
class StepsPrivacyActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val pad = (24 * resources.displayMetrics.density).toInt()
    setContentView(TextView(this).apply {
      text = "RE:SET reads your step count to show your walking against your daily goal.\n\n" +
        "It reads steps only. The daily total is kept with your RE:SET data and syncs to your account if you are signed in. " +
        "It is never sold or shared, and you can turn this off in Health Connect at any time."
      textSize = 17f
      gravity = Gravity.CENTER
      setPadding(pad, pad, pad, pad)
    })
  }
}

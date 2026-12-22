package expo.modules.resetalarm

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

/** What JavaScript can ask of the ringing alarm. */
class ResetAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ResetAlarm")
    Events("onAnswer")

    OnCreate { live = WeakReference(this@ResetAlarmModule) }

    // Android 14 and later can stop an app taking over the screen.
    Function("canUseFullScreen") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) true
      else context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    }

    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }

    AsyncFunction("setAlarms") { json: String -> AlarmStore(context).replace(Alarm.list(json)) }

    Function("getAnswers") { AlarmStore(context).answers().toString() }

    AsyncFunction("dropAnswers") { ids: List<String> -> AlarmStore(context).dropAnswers(ids) }
  }

  companion object {
    private var live: WeakReference<ResetAlarmModule>? = null

    /** Tell the app now, if it is running. Otherwise it reads the answers when it next opens. */
    fun answered() {
      try {
        live?.get()?.sendEvent("onAnswer", Bundle.EMPTY)
      } catch (e: Exception) {
        // The app is closing down.
      }
    }
  }
}

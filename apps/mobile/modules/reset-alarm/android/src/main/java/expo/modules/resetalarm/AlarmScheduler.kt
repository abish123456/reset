package expo.modules.resetalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

/** Hands alarms to Android as alarm clock alarms, which fire on time even when the phone is idle. */
object AlarmScheduler {
  private fun ring(context: Context, key: String): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setAction(AlarmService.ACTION_RING)
      // Makes each alarm's intent its own, so one does not replace another.
      .setData(Uri.parse("resetalarm://ring/" + Uri.encode(key)))
      .putExtra(AlarmService.EXTRA_KEY, key)
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun schedule(context: Context, alarm: Alarm) {
    val manager = context.getSystemService(AlarmManager::class.java)
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val show = open?.let { PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE) }
    try {
      manager.setAlarmClock(AlarmManager.AlarmClockInfo(alarm.at, show), ring(context, alarm.key))
    } catch (e: SecurityException) {
      // Exact alarms were turned off for the app: late is better than never.
      manager.set(AlarmManager.RTC_WAKEUP, alarm.at, ring(context, alarm.key))
    }
  }

  fun cancel(context: Context, key: String) {
    context.getSystemService(AlarmManager::class.java).cancel(ring(context, key))
  }
}

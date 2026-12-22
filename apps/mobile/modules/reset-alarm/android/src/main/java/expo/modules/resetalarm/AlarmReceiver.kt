package expo.modules.resetalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/** Starts the ringing when an alarm is due, and sets the alarms again after a restart or an update. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == AlarmService.ACTION_RING) {
      val service = Intent(context, AlarmService::class.java)
        .setAction(AlarmService.ACTION_RING)
        .putExtra(AlarmService.EXTRA_KEY, intent.getStringExtra(AlarmService.EXTRA_KEY))
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(service) else context.startService(service)
      return
    }
    // One that fell due while the phone was starting still rings.
    val since = System.currentTimeMillis() - 10 * 60_000L
    AlarmStore(context).all().filter { it.at > since }.forEach { AlarmScheduler.schedule(context, it) }
  }
}

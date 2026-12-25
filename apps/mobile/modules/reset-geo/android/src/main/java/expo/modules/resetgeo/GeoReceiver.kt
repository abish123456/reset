package expo.modules.resetgeo

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent

/** Notes each place left or reached, and watches them again after a restart or an update. */
class GeoReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val store = GeoStore(context)
    if (intent.action != Geofences.ACTION) {
      Geofences.register(context, store.spots()) {}
      return
    }
    val event = GeofencingEvent.fromIntent(intent) ?: return
    if (event.hasError()) return
    val type = when (event.geofenceTransition) {
      Geofence.GEOFENCE_TRANSITION_ENTER -> "enter"
      Geofence.GEOFENCE_TRANSITION_EXIT -> "exit"
      else -> return
    }
    val at = event.triggeringLocation?.time ?: System.currentTimeMillis()
    for (fence in event.triggeringGeofences.orEmpty()) {
      val before = store.events()
      val last = if (before.length() > 0) before.getJSONObject(before.length() - 1) else null
      store.addEvent(fence.requestId, type, at)
      // Only worth a word when a whole trip has just ended.
      if (type == "enter" && last != null && last.getString("type") == "exit" && last.getString("spot") != fence.requestId) {
        tell(context, name(store, fence.requestId))
      }
    }
  }

  private fun name(store: GeoStore, id: String): String {
    val spots = store.spots()
    for (i in 0 until spots.length()) if (spots.getJSONObject(i).getString("id") == id) return spots.getJSONObject(i).optString("name", "your place")
    return "your place"
  }

  private fun tell(context: Context, place: String) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(NotificationChannel("trips", "Noticed trips", NotificationManager.IMPORTANCE_DEFAULT))
      android.app.Notification.Builder(context, "trips")
    } else {
      @Suppress("DEPRECATION")
      android.app.Notification.Builder(context)
    }
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)
    if (open != null) builder.setContentIntent(PendingIntent.getActivity(context, 1, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    val notification = builder
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle("You reached $place")
      .setContentText("Open RE:SET to save the trip.")
      .setAutoCancel(true)
      .build()
    try {
      manager.notify(7201, notification)
    } catch (e: SecurityException) {
      // Notifications are not allowed. The trip is still offered when the app opens.
    }
  }
}

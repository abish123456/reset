package expo.modules.resetgeo

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices
import org.json.JSONArray

/** Android watches the circles itself, so it can wake the app even after it was closed. */
object Geofences {
  const val ACTION = "expo.modules.resetgeo.CROSSED"

  private fun target(context: Context): PendingIntent {
    // Android fills in what was crossed, so it must be allowed to change the intent.
    val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    val intent = Intent(context, GeoReceiver::class.java).setAction(ACTION)
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or mutable)
  }

  /** Replaces every watched circle with these. */
  @SuppressLint("MissingPermission")
  fun register(context: Context, spots: JSONArray, done: (Exception?) -> Unit) {
    val client = LocationServices.getGeofencingClient(context)
    val target = target(context)
    client.removeGeofences(target).addOnCompleteListener {
      if (spots.length() == 0) {
        done(null)
        return@addOnCompleteListener
      }
      try {
        val fences = (0 until spots.length()).map { i ->
          val s = spots.getJSONObject(i)
          Geofence.Builder()
            .setRequestId(s.getString("id"))
            .setCircularRegion(s.getDouble("lat"), s.getDouble("lon"), s.getDouble("radius").toFloat())
            .setExpirationDuration(Geofence.NEVER_EXPIRE)
            .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_ENTER or Geofence.GEOFENCE_TRANSITION_EXIT)
            // A minute late is fine and saves battery.
            .setNotificationResponsiveness(60_000)
            .build()
        }
        // No event just for already being inside one.
        val request = GeofencingRequest.Builder().setInitialTrigger(0).addGeofences(fences).build()
        client.addGeofences(request, target)
          .addOnSuccessListener { done(null) }
          .addOnFailureListener { done(it) }
      } catch (e: Exception) {
        done(e)
      }
    }
  }
}

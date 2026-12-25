package expo.modules.resetgeo

import android.content.Context
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray

/** What JavaScript can ask about watched places. */
class ResetGeoModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ResetGeo")

    /** Watches these places. An empty list stops watching. */
    AsyncFunction("watch") { json: String, promise: Promise ->
      val spots = JSONArray(json)
      GeoStore(context).saveSpots(spots)
      Geofences.register(context, spots) { error ->
        if (error == null) promise.resolve(null)
        else promise.reject("ERR_GEOFENCE", error.message ?: "Could not watch places", error)
      }
    }

    Function("getEvents") { GeoStore(context).events().toString() }

    Function("dropEvents") { before: Double -> GeoStore(context).dropEvents(before.toLong()) }

    Function("getTrack") { GeoStore(context).track() }

    Function("setTrack") { json: String? -> GeoStore(context).saveTrack(json) }
  }
}

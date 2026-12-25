package expo.modules.resetgeo

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** What has to outlive the app: the places to watch, what was noticed, and a measured route. */
class GeoStore(context: Context) {
  private val prefs = context.getSharedPreferences("reset-geo", Context.MODE_PRIVATE)

  fun spots(): JSONArray = JSONArray(prefs.getString("spots", "[]"))
  fun saveSpots(spots: JSONArray) = prefs.edit().putString("spots", spots.toString()).apply()

  fun events(): JSONArray = JSONArray(prefs.getString("events", "[]"))

  @Synchronized
  fun addEvent(spot: String, type: String, at: Long) {
    val all = events()
    all.put(JSONObject().put("spot", spot).put("type", type).put("at", at))
    while (all.length() > 200) all.remove(0)
    prefs.edit().putString("events", all.toString()).apply()
  }

  @Synchronized
  fun dropEvents(before: Long) {
    val all = events()
    val kept = JSONArray()
    for (i in 0 until all.length()) if (all.getJSONObject(i).getLong("at") >= before) kept.put(all.getJSONObject(i))
    prefs.edit().putString("events", kept.toString()).apply()
  }

  fun track(): String? = prefs.getString("track", null)
  fun saveTrack(json: String?) = prefs.edit().putString("track", json).apply()
}

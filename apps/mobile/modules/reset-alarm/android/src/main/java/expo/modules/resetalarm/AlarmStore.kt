package expo.modules.resetalarm

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import org.json.JSONArray
import org.json.JSONObject

/** One alarm to ring. `item` is the app's own planned notification, handed back with the answer. */
data class Alarm(
  val key: String,
  val at: Long,
  val title: String,
  val body: String,
  val snoozeMin: Int,
  val confirm: String,
  val item: String,
  /** Set on a snooze made on the alarm screen: the answer that made it. */
  val from: String = ""
) {
  fun toJson(): JSONObject = JSONObject()
    .put("key", key).put("at", at).put("title", title).put("body", body)
    .put("snoozeMin", snoozeMin).put("confirm", confirm).put("item", item).put("from", from)

  companion object {
    fun fromJson(o: JSONObject) = Alarm(
      o.getString("key"), o.getLong("at"), o.optString("title"), o.optString("body"),
      o.optInt("snoozeMin", 10), o.optString("confirm", "Done"), o.optString("item", "{}"), o.optString("from")
    )

    fun list(json: String): List<Alarm> {
      val array = JSONArray(json)
      return (0 until array.length()).map { fromJson(array.getJSONObject(it)) }
    }
  }
}

/** The same text JavaScript writes for a time, so both sides agree on keys. */
fun isoTime(ms: Long): String =
  SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date(ms))

/**
 * What must survive the app being closed or the phone restarting: the alarms to come, the
 * snoozes made on the alarm screen, and the answers the app has not recorded yet.
 */
class AlarmStore(private val context: Context) {
  private val prefs = context.getSharedPreferences("reset-alarm", Context.MODE_PRIVATE)

  private fun read(name: String): List<Alarm> =
    try { Alarm.list(prefs.getString(name, "[]")!!) } catch (e: Exception) { emptyList() }

  private fun write(name: String, alarms: List<Alarm>) {
    prefs.edit().putString(name, JSONArray(alarms.map { it.toJson() }).toString()).commit()
  }

  fun all(): List<Alarm> = synchronized(LOCK) {
    val planned = read("planned")
    planned + read("snoozed").filter { s -> planned.none { it.key == s.key } }
  }

  fun find(key: String): Alarm? = all().firstOrNull { it.key == key }

  /** The app's new plan. A snooze the app has not heard about yet is kept. */
  fun replace(planned: List<Alarm>) = synchronized(LOCK) {
    val now = System.currentTimeMillis()
    val unheard = answerIds()
    val keep = read("snoozed").filter { s -> s.at > now && s.from in unheard && planned.none { it.key == s.key } }
    val next = planned + keep
    all().filter { old -> next.none { it.key == old.key } }.forEach { AlarmScheduler.cancel(context, it.key) }
    write("planned", planned)
    write("snoozed", keep)
    next.filter { it.at > now }.forEach { AlarmScheduler.schedule(context, it) }
  }

  /** Ring again later. Scheduled here, so it rings even if the app is never opened. */
  fun snooze(alarm: Alarm, now: Long, from: String) = synchronized(LOCK) {
    // Must match snoozeAgain() in @reset/core.
    val at = maxOf(now, alarm.at) + alarm.snoozeMin * 60_000L
    val base = if (alarm.key.startsWith("snooze:")) alarm.key.removePrefix("snooze:").replace(Regex(":\\d+$"), "") else alarm.key
    val key = "snooze:$base:$at"
    val item = try {
      JSONObject(alarm.item).put("key", key).put("at", isoTime(at)).toString()
    } catch (e: Exception) { alarm.item }
    val again = alarm.copy(key = key, at = at, item = item, from = from)
    write("snoozed", read("snoozed").filter { it.key != key && it.at > now } + again)
    AlarmScheduler.schedule(context, again)
  }

  fun answers(): JSONArray = synchronized(LOCK) {
    try { JSONArray(prefs.getString("answers", "[]")) } catch (e: Exception) { JSONArray() }
  }

  private fun answerIds(): Set<String> {
    val array = answers()
    return (0 until array.length()).map { array.getJSONObject(it).optString("id") }.toSet()
  }

  fun addAnswer(answer: JSONObject) = synchronized(LOCK) {
    prefs.edit().putString("answers", answers().put(answer).toString()).commit()
    Unit
  }

  fun dropAnswers(ids: List<String>) = synchronized(LOCK) {
    val array = answers()
    val left = (0 until array.length()).map { array.getJSONObject(it) }.filter { it.optString("id") !in ids }
    prefs.edit().putString("answers", JSONArray(left).toString()).commit()
    Unit
  }

  companion object {
    private val LOCK = Any()
  }
}

package expo.modules.resetalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import java.lang.ref.WeakReference
import org.json.JSONObject

/** Rings and vibrates until the alarm is answered. */
class AlarmService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val giveUp = Runnable { missed() }
  private var player: MediaPlayer? = null
  private var wake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val key = intent?.getStringExtra(EXTRA_KEY)
    when (intent?.action) {
      ACTION_RING -> {
        val alarm = key?.let { AlarmStore(this).find(it) }
        if (alarm != null && ringing.none { it.key == alarm.key }) ringing.add(alarm)
        // Android wants the notification up at once, even if there turns out to be nothing to ring.
        show()
        if (ringing.isEmpty()) stopRinging() else startRinging()
      }
      ACTION_ANSWER -> answer(key, intent.getStringExtra(EXTRA_ACTION))
      else -> if (ringing.isEmpty()) stopSelf()
    }
    return START_NOT_STICKY
  }

  private fun answer(key: String?, action: String?) {
    val alarm = ringing.firstOrNull { it.key == key }
    if (alarm == null || action == null) {
      if (ringing.isEmpty()) stopRinging()
      return
    }
    val now = System.currentTimeMillis()
    val item = try { JSONObject(alarm.item) } catch (e: Exception) { JSONObject() }
    val id = "${alarm.key}@${item.optString("at")}:$action"
    val store = AlarmStore(this)
    store.addAnswer(
      JSONObject().put("id", id).put("action", action).put("minutes", alarm.snoozeMin).put("answeredAt", isoTime(now)).put("item", item)
    )
    if (action == "snooze") store.snooze(alarm, now, id)
    ringing.remove(alarm)
    ResetAlarmModule.answered()
    if (ringing.isEmpty()) stopRinging() else {
      show()
      startRinging()
      screen?.get()?.render()
    }
  }

  private fun screenIntent(): PendingIntent = PendingIntent.getActivity(
    this, 0, Intent(this, RingActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
  )

  private fun button(alarm: Alarm, label: String, action: String, code: Int): Notification.Action {
    val intent = Intent(this, AlarmService::class.java)
      .setAction(ACTION_ANSWER)
      .setData(Uri.parse("resetalarm://$action/" + Uri.encode(alarm.key)))
      .putExtra(EXTRA_KEY, alarm.key)
      .putExtra(EXTRA_ACTION, action)
    val pending = PendingIntent.getService(this, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    return Notification.Action.Builder(null as Icon?, label, pending).build()
  }

  private fun builder(): Notification.Builder {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      return Notification.Builder(this).setPriority(Notification.PRIORITY_MAX)
    }
    // Silent: the service plays the sound itself, on the alarm volume, until it is answered.
    val channel = NotificationChannel(CHANNEL, "Ringing alarm", NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null)
      enableVibration(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    return Notification.Builder(this, CHANNEL)
  }

  private fun show() {
    val alarm = ringing.firstOrNull()
    val note = builder()
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(alarm?.title ?: "Alarm")
      .setContentText(alarm?.body ?: "")
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
    if (alarm != null) {
      val screen = screenIntent()
      note.setContentIntent(screen)
        .setFullScreenIntent(screen, true)
        .addAction(button(alarm, alarm.confirm, "confirm", 1))
        .addAction(button(alarm, "Snooze ${alarm.snoozeMin} min", "snooze", 2))
        .addAction(button(alarm, "Skip", "skip", 3))
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_ID, note.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
    } else {
      startForeground(NOTIFICATION_ID, note.build())
    }
  }

  private fun startRinging() {
    handler.removeCallbacks(giveUp)
    handler.postDelayed(giveUp, RING_FOR_MS)

    if (wake == null) {
      wake = (getSystemService(Context.POWER_SERVICE) as PowerManager)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "reset:alarm")
        .apply { setReferenceCounted(false) }
    }
    wake?.acquire(RING_FOR_MS + 10_000L)

    if (player != null) return
    val sound = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    player = try {
      MediaPlayer().apply {
        setAudioAttributes(sound)
        setDataSource(this@AlarmService, uri)
        isLooping = true
        prepare()
        start()
      }
    } catch (e: Exception) {
      null // It still vibrates.
    }
    val pattern = longArrayOf(0, 800, 600)
    @Suppress("DEPRECATION")
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    @Suppress("DEPRECATION")
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), sound)
    else vibrator.vibrate(pattern, 0, sound)
  }

  /** Nobody answered: stop making noise and leave a note. Nothing is recorded. */
  private fun missed() {
    val manager = getSystemService(NotificationManager::class.java)
    ringing.forEach {
      manager.notify(
        it.key.hashCode(),
        builder().setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
          .setContentTitle("Missed alarm: ${it.title}")
          .setContentText("It rang for 5 minutes.")
          .setAutoCancel(true)
          .build()
      )
    }
    ringing.clear()
    stopRinging()
  }

  private fun stopRinging() {
    screen?.get()?.finish()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacks(giveUp)
    player?.release()
    player = null
    @Suppress("DEPRECATION")
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
    if (wake?.isHeld == true) wake?.release()
    ringing.clear()
    screen?.get()?.finish()
    super.onDestroy()
  }

  companion object {
    const val ACTION_RING = "expo.modules.resetalarm.RING"
    const val ACTION_ANSWER = "expo.modules.resetalarm.ANSWER"
    const val EXTRA_KEY = "key"
    const val EXTRA_ACTION = "action"
    private const val CHANNEL = "reset-ringing"
    private const val NOTIFICATION_ID = 4207
    private const val RING_FOR_MS = 5 * 60_000L

    /** Alarms ringing now; the first is the one on screen. */
    val ringing = mutableListOf<Alarm>()
    var screen: WeakReference<RingActivity>? = null
  }
}

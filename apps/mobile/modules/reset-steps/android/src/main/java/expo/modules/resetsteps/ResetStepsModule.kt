package expo.modules.resetsteps

import android.content.Context
import android.content.pm.PackageManager
import android.health.connect.AggregateRecordsRequest
import android.health.connect.AggregateRecordsResponse
import android.health.connect.HealthConnectException
import android.health.connect.HealthConnectManager
import android.health.connect.TimeInstantRangeFilter
import android.health.connect.datatypes.StepsRecord
import android.os.Build
import android.os.OutcomeReceiver
import androidx.annotation.RequiresApi
import expo.modules.interfaces.permissions.PermissionsResponseListener
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant

private const val READ_STEPS = "android.permission.health.READ_STEPS"

/** Reads step totals from Health Connect, which is part of Android from version 14. */
class ResetStepsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val available get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE

  private fun granted() = available && context.checkSelfPermission(READ_STEPS) == PackageManager.PERMISSION_GRANTED

  override fun definition() = ModuleDefinition {
    Name("ResetSteps")

    Function("isAvailable") { available }

    Function("hasPermission") { granted() }

    AsyncFunction("requestPermission") { promise: Promise ->
      val permissions = appContext.permissions
      if (!available || permissions == null) {
        promise.resolve(false)
      } else {
        permissions.askForPermissions(
          PermissionsResponseListener { result -> promise.resolve(result[READ_STEPS]?.status == PermissionsStatus.GRANTED) },
          READ_STEPS
        )
      }
    }

    AsyncFunction("stepsBetween") { start: Double, end: Double, promise: Promise ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && granted() && end > start) {
        read(start.toLong(), end.toLong(), promise)
      } else {
        promise.resolve(0)
      }
    }
  }

  @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
  private fun read(start: Long, end: Long, promise: Promise) {
    val manager = context.getSystemService(HealthConnectManager::class.java)
    if (manager == null) {
      promise.resolve(0)
      return
    }
    val range = TimeInstantRangeFilter.Builder()
      .setStartTime(Instant.ofEpochMilli(start))
      .setEndTime(Instant.ofEpochMilli(end))
      .build()
    val request = AggregateRecordsRequest.Builder<Long>(range).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build()
    manager.aggregate(
      request,
      context.mainExecutor,
      object : OutcomeReceiver<AggregateRecordsResponse<Long>, HealthConnectException> {
        override fun onResult(result: AggregateRecordsResponse<Long>) {
          promise.resolve((result.get(StepsRecord.STEPS_COUNT_TOTAL) ?: 0L).toInt())
        }

        override fun onError(error: HealthConnectException) {
          promise.reject("ERR_STEPS", error.message ?: "Could not read steps", error)
        }
      }
    )
  }
}

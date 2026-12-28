package app.dekhrekh.shield

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.io.BufferedReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

data class ApiCallResult(
    val ok: Boolean,
    val statusCode: Int,
    val json: JSONObject?,
    val error: String?,
)

data class LiveCallCheckOutcome(
    val whitelisted: Boolean,
    val match: ScamCallerEntry?,
)

object ShieldApiClient {
    private val executor = Executors.newFixedThreadPool(4)
    private val mainHandler = Handler(Looper.getMainLooper())

    private fun executeRequest(
        method: String,
        path: String,
        pairingCode: String,
        body: JSONObject? = null,
        connectTimeoutMs: Int = 8000,
        readTimeoutMs: Int = 25000,
    ): ApiCallResult {
        var conn: HttpURLConnection? = null
        return try {
            val url = URL("${ShieldConfig.BASE_URL}$path")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                setRequestProperty("Accept", "application/json")
                setRequestProperty("x-device-token", pairingCode)
                if (body != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                }
            }

            if (body != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(body.toString())
                    writer.flush()
                }
            }

            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use(BufferedReader::readText).orEmpty()
            val parsed = if (text.isNotBlank()) runCatching { JSONObject(text) }.getOrNull() else null

            if (code in 200..299) {
                ApiCallResult(true, code, parsed, null)
            } else {
                val msg = parsed?.optString("error")?.takeIf { it.isNotBlank() } ?: "HTTP $code"
                ApiCallResult(false, code, parsed, msg)
            }
        } catch (err: Exception) {
            ApiCallResult(false, 0, null, err.message ?: "Network error")
        } finally {
            conn?.disconnect()
        }
    }

    fun verifyPairing(
        context: Context,
        code: String,
        deviceModel: String,
        onComplete: (ApiCallResult) -> Unit,
    ) {
        executor.execute {
            val payload = JSONObject().apply {
                put("pairingCode", code)
                put("deviceModel", deviceModel)
            }
            val result = executeRequest("POST", "/api/ingest/pair", code, payload)
            if (result.ok && result.json != null) {
                val owner = result.json.optString("ownerName", "Dekh-Rekh Member")
                val label = result.json.optString("deviceLabel", deviceModel)
                ShieldConfig.savePairingInfo(context, code, owner, label)
            }
            mainHandler.post { onComplete(result) }
        }
    }

    @JvmStatic
    fun syncScamList(
        context: Context,
        force: Boolean = false,
        onComplete: ((Boolean, Int) -> Unit)? = null,
    ) {
        val code = ShieldConfig.getPairingCode(context)
        if (code.length != 6) {
            onComplete?.let { mainHandler.post { it(false, ShieldConfig.getCachedScamCount(context)) } }
            return
        }
        if (!force && !ShieldConfig.isScamCacheStale(context)) {
            onComplete?.let { mainHandler.post { it(true, ShieldConfig.getCachedScamCount(context)) } }
            return
        }

        executor.execute {
            val res = executeRequest("GET", "/api/ingest/scam-list", code)
            var count = ShieldConfig.getCachedScamCount(context)
            var success = false
            if (res.ok && res.json != null) {
                val arr = res.json.optJSONArray("numbers")
                if (arr != null) {
                    ShieldConfig.saveScamListJson(context, arr)
                    count = arr.length()
                    success = true
                }
            }
            onComplete?.let { cb -> mainHandler.post { cb(success, count) } }
        }
    }

    fun ingestNotification(
        context: Context,
        packageName: String,
        appName: String,
        sender: String,
        title: String,
        text: String,
    ) {
        val code = ShieldConfig.getPairingCode(context)
        if (code.length != 6) return

        executor.execute {
            val payload = JSONObject().apply {
                put("pairingCode", code)
                put("packageName", packageName)
                put("appName", appName)
                put("sender", sender)
                put("title", title)
                put("text", text)
                put("timestamp", System.currentTimeMillis())
            }
            val res = executeRequest("POST", "/api/ingest/notification", code, payload)
            if (res.ok && res.json != null) {
                val riskScore = res.json.optInt("riskScore", 0)
                val decision = res.json.optString("decision", "")
                val threatId = res.json.optString("threatId", "")
                val titleText = res.json.optString("title", "Suspicious Message Detected")
                val explanation = res.json.optString("explanation", "Open Dekh-Rekh to inspect safely.")
                if (decision == "flagged_threat" && riskScore >= 35) {
                    ShieldConfig.incrementAlertsSent(context)
                    ShieldAlertNotifier.showThreatAlert(
                        context = context,
                        title = "Dekh-Rekh ($riskScore/100): $titleText",
                        body = explanation,
                        threatId = threatId,
                    )
                }
            }
        }
    }

    fun checkIncomingCallLive(
        context: Context,
        phoneNumber: String,
        timeoutMs: Long = 2200L,
    ): LiveCallCheckOutcome? {
        val code = ShieldConfig.getPairingCode(context)
        if (code.length != 6) return null

        val outcomeRef = AtomicReference<LiveCallCheckOutcome?>(null)
        val latch = CountDownLatch(1)
        executor.execute {
            try {
                val encoded = URLEncoder.encode(phoneNumber, "UTF-8")
                val res = executeRequest(
                    method = "GET",
                    path = "/api/ingest/call-check?phone=$encoded",
                    pairingCode = code,
                    connectTimeoutMs = 1500,
                    readTimeoutMs = 1800,
                )
                if (res.ok && res.json != null) {
                    val whitelisted = res.json.optBoolean("whitelisted", false)
                    val matched = res.json.optBoolean("matched", false)
                    val obj = if (matched) res.json.optJSONObject("match") else null
                    val entry = if (obj != null) {
                        ScamCallerEntry(
                            phoneNumber = obj.optString("phoneNumber", phoneNumber),
                            digitsOnly = obj.optString("digitsOnly", ShieldConfig.normalizeDigits(phoneNumber)),
                            category = obj.optString("category", "Reported Scam Caller"),
                            seriesType = obj.optString("seriesType", "10-digit-mobile"),
                            riskLevel = obj.optString("riskLevel", "high"),
                            reportCount = obj.optInt("reportCount", 1),
                            isVerifiedScam = obj.optBoolean("isVerifiedScam", false),
                        )
                    } else {
                        null
                    }
                    outcomeRef.set(LiveCallCheckOutcome(whitelisted, entry))
                }
            } catch (_: Exception) {
                // Keep screening responsive within Android's 5s deadline
            } finally {
                latch.countDown()
            }
        }
        try {
            latch.await(timeoutMs, TimeUnit.MILLISECONDS)
        } catch (_: InterruptedException) {
            // ignore
        }
        return outcomeRef.get()
    }

    fun ingestCall(
        context: Context,
        phoneNumber: String,
        callerName: String?,
        screeningAction: String,
        matchedCategory: String?,
        matchedRiskLevel: String?,
    ) {
        val code = ShieldConfig.getPairingCode(context)
        if (code.length != 6) return

        executor.execute {
            val payload = JSONObject().apply {
                put("pairingCode", code)
                put("phoneNumber", phoneNumber)
                if (!callerName.isNullOrBlank()) put("callerName", callerName)
                put("screeningAction", screeningAction)
                if (!matchedCategory.isNullOrBlank()) put("matchedCategory", matchedCategory)
                if (!matchedRiskLevel.isNullOrBlank()) put("matchedRiskLevel", matchedRiskLevel)
                put("timestamp", System.currentTimeMillis())
            }
            val res = executeRequest("POST", "/api/ingest/call", code, payload)
            if (res.ok && res.json != null) {
                val threatId = res.json.optString("threatId", "")
                val riskScore = res.json.optInt("riskScore", 0)
                if (threatId.isNotBlank() && riskScore >= 35) {
                    ShieldConfig.incrementAlertsSent(context)
                }
            }
        }
    }
}

object ShieldAlertNotifier {
    private const val CHANNEL_ID = "dekhrekh_live_shield"

    fun showThreatAlert(
        context: Context,
        title: String,
        body: String,
        threatId: String? = null,
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                android.Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Dekh-Rekh Live Scam Shield",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Real-time warnings for flagged WhatsApp/SMS links and scam callers"
                enableVibration(true)
            }
            mgr.createNotificationChannel(channel)
        }

        val targetUrl = if (!threatId.isNullOrBlank()) {
            "${ShieldConfig.BASE_URL}/?threat=$threatId"
        } else {
            ShieldConfig.BASE_URL
        }

        val openIntent = Intent(context, LauncherActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse(targetUrl)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }

        val pendingIntent = PendingIntent.getActivity(
            context,
            (System.currentTimeMillis() and 0xFFFF).toInt(),
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_icon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        mgr.notify((System.currentTimeMillis() and 0x7FFFFFFF).toInt(), notification)
    }
}

package app.dekhrekh.shield

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

data class ScamCallerEntry(
    val phoneNumber: String,
    val digitsOnly: String,
    val category: String,
    val seriesType: String,
    val riskLevel: String,
    val reportCount: Int,
    val isVerifiedScam: Boolean,
)

object ShieldConfig {
    const val BASE_URL = "https://dekh-rekh.vercel.app"
    const val SETTINGS_URL = "$BASE_URL/settings"
    private const val PREFS_NAME = "dekhrekh_fullshield_prefs"

    private const val KEY_PAIRING_CODE = "pairing_code"
    private const val KEY_OWNER_NAME = "owner_name"
    private const val KEY_DEVICE_LABEL = "device_label"
    private const val KEY_SETUP_VISITED = "setup_visited"
    private const val KEY_SCAM_LIST_JSON = "scam_list_json"
    private const val KEY_SCAM_SYNC_AT = "scam_sync_at"
    private const val KEY_SCAM_COUNT = "scam_count"
    private const val KEY_ALERTS_SENT = "alerts_sent"
    private const val KEY_CALLS_SCREENED = "calls_screened"
    private const val KEY_SHIELD_PAUSED = "shield_paused"

    private const val SCAM_CACHE_TTL_MS = 2 * 60 * 1000L

    private fun prefs(context: Context): SharedPreferences {
        return context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    @JvmStatic
    fun getPairingCode(context: Context): String {
        return prefs(context).getString(KEY_PAIRING_CODE, "")?.trim().orEmpty()
    }

    @JvmStatic
    fun isShieldPaused(context: Context): Boolean {
        return prefs(context).getBoolean(KEY_SHIELD_PAUSED, false)
    }

    fun setShieldPaused(context: Context, paused: Boolean) {
        prefs(context).edit().putBoolean(KEY_SHIELD_PAUSED, paused).apply()
    }

    fun isPaired(context: Context): Boolean {
        return getPairingCode(context).length == 6
    }

    @JvmStatic
    fun shouldLaunchSetupFirst(context: Context): Boolean {
        val p = prefs(context)
        val paired = p.getString(KEY_PAIRING_CODE, "").orEmpty().length == 6
        val visited = p.getBoolean(KEY_SETUP_VISITED, false)
        return !paired && !visited
    }

    fun markSetupVisited(context: Context) {
        prefs(context).edit().putBoolean(KEY_SETUP_VISITED, true).apply()
    }

    fun savePairingInfo(
        context: Context,
        code: String,
        ownerName: String,
        deviceLabel: String,
    ) {
        prefs(context).edit()
            .putString(KEY_PAIRING_CODE, code)
            .putString(KEY_OWNER_NAME, ownerName)
            .putString(KEY_DEVICE_LABEL, deviceLabel)
            .putBoolean(KEY_SETUP_VISITED, true)
            .apply()
    }

    fun getOwnerName(context: Context): String {
        return prefs(context).getString(KEY_OWNER_NAME, "").orEmpty()
    }

    fun getDeviceLabel(context: Context): String {
        return prefs(context).getString(KEY_DEVICE_LABEL, "").orEmpty()
    }

    fun isScamCacheStale(context: Context): Boolean {
        val lastSync = prefs(context).getLong(KEY_SCAM_SYNC_AT, 0L)
        return System.currentTimeMillis() - lastSync > SCAM_CACHE_TTL_MS
    }

    fun saveScamListJson(context: Context, rawJsonArray: JSONArray) {
        prefs(context).edit()
            .putString(KEY_SCAM_LIST_JSON, rawJsonArray.toString())
            .putInt(KEY_SCAM_COUNT, rawJsonArray.length())
            .putLong(KEY_SCAM_SYNC_AT, System.currentTimeMillis())
            .apply()
    }

    fun getCachedScamCount(context: Context): Int {
        return prefs(context).getInt(KEY_SCAM_COUNT, 0)
    }

    fun incrementAlertsSent(context: Context) {
        val p = prefs(context)
        p.edit().putInt(KEY_ALERTS_SENT, p.getInt(KEY_ALERTS_SENT, 0) + 1).apply()
    }

    fun incrementCallsScreened(context: Context) {
        val p = prefs(context)
        p.edit().putInt(KEY_CALLS_SCREENED, p.getInt(KEY_CALLS_SCREENED, 0) + 1).apply()
    }

    fun getAlertsSent(context: Context): Int = prefs(context).getInt(KEY_ALERTS_SENT, 0)

    fun getCallsScreened(context: Context): Int = prefs(context).getInt(KEY_CALLS_SCREENED, 0)

    fun normalizeDigits(raw: String): String {
        return raw.filter { it.isDigit() }
    }

    fun findCachedScamMatch(context: Context, incomingPhone: String): ScamCallerEntry? {
        val incomingDigits = normalizeDigits(incomingPhone)
        if (incomingDigits.length < 6) return null
        val incomingLast10 = if (incomingDigits.length >= 10) incomingDigits.takeLast(10) else incomingDigits

        val raw = prefs(context).getString(KEY_SCAM_LIST_JSON, null) ?: return null
        return try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val obj: JSONObject = arr.optJSONObject(i) ?: continue
                val cachedDigits = normalizeDigits(obj.optString("digitsOnly", obj.optString("phoneNumber", "")))
                if (cachedDigits.isEmpty()) continue
                val cachedLast10 = if (cachedDigits.length >= 10) cachedDigits.takeLast(10) else cachedDigits
                if (cachedDigits == incomingDigits || (incomingLast10.length == 10 && cachedLast10 == incomingLast10)) {
                    return ScamCallerEntry(
                        phoneNumber = obj.optString("phoneNumber", incomingPhone),
                        digitsOnly = cachedDigits,
                        category = obj.optString("category", "Reported Scam Caller"),
                        seriesType = obj.optString("seriesType", "10-digit-mobile"),
                        riskLevel = obj.optString("riskLevel", "high"),
                        reportCount = obj.optInt("reportCount", 1),
                        isVerifiedScam = obj.optBoolean("isVerifiedScam", false),
                    )
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }
}

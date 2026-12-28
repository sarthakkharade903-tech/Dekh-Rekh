package app.dekhrekh.shield

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService

class UnityCallScreeningService : CallScreeningService() {

    override fun onScreenCall(callDetails: Call.Details) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            callDetails.callDirection != Call.Details.DIRECTION_INCOMING
        ) {
            respondToCall(callDetails, CallResponse.Builder().build())
            return
        }

        val rawNumber = callDetails.handle?.schemeSpecificPart?.trim().orEmpty()
        val callerName = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            callDetails.callerDisplayName?.trim()
        } else {
            null
        }

        if (rawNumber.isBlank()) {
            respondToCall(callDetails, CallResponse.Builder().build())
            return
        }

        ShieldConfig.incrementCallsScreened(applicationContext)

        // Sub-50ms local cache + TRAI series check so respondToCall completes well under Android's 5s limit
        val cachedMatch = ShieldConfig.findCachedScamMatch(applicationContext, rawNumber)
        val seriesFlag = classifyFastPhoneRisk(rawNumber)

        val responseBuilder = CallResponse.Builder()
        if (cachedMatch != null && cachedMatch.isVerifiedScam && cachedMatch.riskLevel == "critical") {
            responseBuilder.setSilenceCall(false)
            responseBuilder.setSkipCallLog(false)
            responseBuilder.setSkipNotification(false)
        }
        respondToCall(callDetails, responseBuilder.build())

        if (cachedMatch != null || seriesFlag != null) {
            val category = cachedMatch?.category ?: seriesFlag!!.first
            val riskLevel = cachedMatch?.riskLevel ?: seriesFlag!!.second
            val displayCaller = if (!callerName.isNullOrBlank()) "$callerName ($rawNumber)" else rawNumber

            ShieldAlertNotifier.showThreatAlert(
                context = applicationContext,
                title = "Suspicious Incoming Call: $displayCaller",
                body = "$category — Do NOT share OTP, UPI PIN, or install remote-access apps.",
                threatId = null,
            )

            ShieldApiClient.ingestCall(
                context = applicationContext,
                phoneNumber = rawNumber,
                callerName = callerName,
                screeningAction = if (cachedMatch != null) "cached_scam_hit" else "series_risk_alert",
                matchedCategory = category,
                matchedRiskLevel = riskLevel,
            )
        }

        // Refresh local cache quietly when stale
        ShieldApiClient.syncScamList(applicationContext, force = false)
    }

    private fun classifyFastPhoneRisk(rawNumber: String): Pair<String, String>? {
        val trimmed = rawNumber.trim()
        val digits = ShieldConfig.normalizeDigits(trimmed)
        if (digits.length < 6) return null

        val without91 = if (digits.startsWith("91") && digits.length > 10) digits.drop(2) else digits

        if (trimmed.startsWith("+") && !trimmed.startsWith("+91")) {
            return "Foreign / Possible Spoofed VoIP Call ($trimmed)" to "high"
        }

        if (without91.startsWith("140") || digits.startsWith("140")) {
            return "TRAI 140 Telemarketing Series" to "medium"
        }

        return null
    }
}

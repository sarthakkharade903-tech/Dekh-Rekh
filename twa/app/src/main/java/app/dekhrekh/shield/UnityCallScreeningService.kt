package app.dekhrekh.shield

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService

class UnityCallScreeningService : CallScreeningService() {

    override fun onScreenCall(callDetails: Call.Details) {
        if (ShieldConfig.isShieldPaused(applicationContext)) {
            respondToCall(callDetails, CallResponse.Builder().build())
            return
        }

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

        // 1. Sub-10ms local cache check, then live cloud check (<2.2s) if not cached yet
        val cachedMatch = ShieldConfig.findCachedScamMatch(applicationContext, rawNumber)
        val liveOutcome = if (cachedMatch == null && ShieldConfig.isPaired(applicationContext)) {
            ShieldApiClient.checkIncomingCallLive(applicationContext, rawNumber, 2200L)
        } else {
            null
        }

        if (liveOutcome?.whitelisted == true) {
            respondToCall(callDetails, CallResponse.Builder().build())
            return
        }

        val effectiveMatch = cachedMatch ?: liveOutcome?.match
        val seriesFlag = classifyFastPhoneRisk(rawNumber)

        val responseBuilder = CallResponse.Builder()
        if (effectiveMatch != null && effectiveMatch.isVerifiedScam && effectiveMatch.riskLevel == "critical") {
            responseBuilder.setSilenceCall(false)
            responseBuilder.setSkipCallLog(false)
            responseBuilder.setSkipNotification(false)
        }
        respondToCall(callDetails, responseBuilder.build())

        if (effectiveMatch != null || seriesFlag != null) {
            val category = effectiveMatch?.category ?: seriesFlag!!.first
            val riskLevel = effectiveMatch?.riskLevel ?: seriesFlag!!.second
            val displayCaller = if (!callerName.isNullOrBlank()) "$callerName ($rawNumber)" else rawNumber

            ShieldAlertNotifier.showScamCallWarning(
                context = applicationContext,
                callerDisplay = displayCaller,
                category = category,
                riskLevel = riskLevel,
            )

            ShieldApiClient.ingestCall(
                context = applicationContext,
                phoneNumber = rawNumber,
                callerName = callerName,
                screeningAction = if (effectiveMatch != null) "scam_directory_hit" else "series_risk_alert",
                matchedCategory = category,
                matchedRiskLevel = riskLevel,
            )
        }

        // Refresh local cache quietly when stale or after a new live hit
        ShieldApiClient.syncScamList(applicationContext, force = (liveOutcome?.match != null))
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

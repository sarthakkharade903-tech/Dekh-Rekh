package app.dekhrekh.shield

data class PreFilterVerdict(
    val shouldEscalate: Boolean,
    val reason: String,
)

object NotificationPreFilter {
    val MONITORED_PACKAGES = setOf(
        "com.whatsapp",
        "com.whatsapp.w4b",
        "com.google.android.apps.messaging",
        "com.android.mms",
        "com.samsung.android.messaging",
        "com.miui.mms",
        "com.android.messaging",
        "com.oneplus.mms",
        "com.coloros.mms",
    )

    private val URL_REGEX = Regex("""(?:https?://|www\.|[a-z0-9-]+\.(?:bit\.ly|tinyurl\.com|cutt\.ly|t\.co|rb\.gy|is\.gd|apk|xyz|top|club|online|site|icu|vip|shop|click|link))\S*""", RegexOption.IGNORE_CASE)
    private val UPI_REGEX = Regex("""(?:upi://(?:pay|mandate|collect)|[a-z0-9._-]+@(?:ybl|okaxis|oksbi|okicici|okhdfcbank|paytm|ibl|axl|sbi|hdfcbank|icici))""", RegexOption.IGNORE_CASE)
    private val APK_OR_REMOTE_REGEX = Regex("""\b(?:anydesk|teamviewer|rustdesk|quicksupport|airdroid|screen\s*share)\b|\.apk\b""", RegexOption.IGNORE_CASE)
    private val PHONE_IN_TEXT_REGEX = Regex("""(?:\+91[\s-]?)?[6-9]\d{9}|\b(?:1800|1860|140|1600)\d{4,7}\b""")
    private val BENIGN_OTP_REGEX = Regex("""(?:\b(?:otp|one time password)\b.*\b(?:do not share|never share|valid for)\b|\b(?:credited to a/c|debited from a/c|avl bal|available balance|spent on card)\b)""", RegexOption.IGNORE_CASE)

    private val SCAM_KEYWORDS = listOf(
        "kyc",
        "blocked",
        "suspend",
        "suspended",
        "freeze",
        "frozen",
        "disconnect",
        "disconnected",
        "electricity",
        "bijli",
        "mseb",
        "msedcl",
        "bescom",
        "digital arrest",
        "cbi",
        "trai",
        "narcotics",
        "cyber crime",
        "police",
        "customs",
        "warrant",
        "legal notice",
        "aadhaar",
        "pan card",
        "pan update",
        "sim block",
        "lottery",
        "prize",
        "cashback",
        "refund",
        "claim now",
        "share otp",
        "tell otp",
        "send otp",
        "otp batao",
        "otp pathva",
        "urgent",
        "immediately",
        "24 hours",
        "tonight",
        "challan",
        "echallan",
        "parivahan",
        "wedding card",
        "shadi card",
        "lagna patrika",
        "courier",
        "fedex",
        "bluedart",
        "dhl",
        "customer care",
        "helpline",
        "autopay",
        "mandate",
        "guaranteed return",
        "part-time job",
        "prepaid task",
        // Devanagari Hindi & Marathi triggers
        "केवाईसी",
        "बिजली",
        "वीज",
        "खाता बंद",
        "खाते बंद",
        "लॉटरी",
        "अटक",
        "गिरफ्तार",
        "डिजिटल अरेस्ट",
        "ओटीपी",
        "चालान",
        "इनाम",
        "बक्षीस",
        "रिफंड",
    )

    fun packageDisplayName(packageName: String): String {
        return when (packageName) {
            "com.whatsapp" -> "WhatsApp"
            "com.whatsapp.w4b" -> "WhatsApp Business"
            "com.google.android.apps.messaging" -> "Google Messages"
            "com.samsung.android.messaging" -> "Samsung Messages"
            else -> "SMS"
        }
    }

    /**
     * Privacy-first local gate: ordinary personal messages never leave the Android device.
     */
    fun evaluate(sender: String, text: String): PreFilterVerdict {
        val combined = "$sender\n$text".trim()
        if (combined.length < 4) {
            return PreFilterVerdict(false, "Too short")
        }

        if (APK_OR_REMOTE_REGEX.containsMatchIn(combined)) {
            return PreFilterVerdict(true, "APK or remote screen-share app reference")
        }

        if (UPI_REGEX.containsMatchIn(combined)) {
            return PreFilterVerdict(true, "UPI payment or mandate URI detected")
        }

        if (URL_REGEX.containsMatchIn(combined)) {
            return PreFilterVerdict(true, "Link or shortened URL detected")
        }

        val lower = combined.lowercase()
        val hasScamKeyword = SCAM_KEYWORDS.any { lower.contains(it) }
        val hasCallbackNumber = PHONE_IN_TEXT_REGEX.containsMatchIn(text)

        if (hasScamKeyword) {
            return PreFilterVerdict(true, "Suspicious urgency or scam phrase detected")
        }

        if (hasCallbackNumber && !BENIGN_OTP_REGEX.containsMatchIn(lower)) {
            return PreFilterVerdict(true, "Unknown callback phone number inside message")
        }

        return PreFilterVerdict(false, "Benign personal message dropped locally")
    }
}

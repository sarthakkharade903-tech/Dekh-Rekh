package app.dekhrekh.shield

import android.app.Notification
import android.os.Bundle
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.util.concurrent.ConcurrentHashMap

class UnityNotificationListenerService : NotificationListenerService() {

    private val recentSignatures = ConcurrentHashMap<String, Long>()

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (ShieldConfig.isShieldPaused(applicationContext)) return

        val pkg = sbn.packageName ?: return
        if (pkg == packageName) return
        if (!NotificationPreFilter.MONITORED_PACKAGES.contains(pkg)) return

        val notification = sbn.notification ?: return
        if ((notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
        if ((notification.flags and Notification.FLAG_ONGOING_EVENT) != 0) return

        if (!ShieldConfig.isPaired(this)) return

        val extras = notification.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val plainText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()

        val (resolvedSender, resolvedBody) = extractLatestMessage(title, bigText.ifEmpty { plainText }, extras)
        if (resolvedBody.isBlank()) return

        if (isDuplicateRecently(pkg, resolvedSender, resolvedBody)) return

        val verdict = NotificationPreFilter.evaluate(resolvedSender, resolvedBody)
        if (!verdict.shouldEscalate) return

        ShieldApiClient.ingestNotification(
            context = applicationContext,
            packageName = pkg,
            appName = NotificationPreFilter.packageDisplayName(pkg),
            sender = resolvedSender,
            title = title,
            text = resolvedBody,
        )
    }

    @Suppress("DEPRECATION")
    private fun extractLatestMessage(
        fallbackTitle: String,
        fallbackBody: String,
        extras: Bundle,
    ): Pair<String, String> {
        val rawMessages = extras.getParcelableArray(Notification.EXTRA_MESSAGES)
        if (rawMessages != null && rawMessages.isNotEmpty()) {
            val lastBundle = rawMessages.last() as? Bundle
            if (lastBundle != null) {
                val msgText = lastBundle.getCharSequence("text")?.toString()?.trim().orEmpty()
                val msgSender = lastBundle.getCharSequence("sender")?.toString()?.trim().orEmpty()
                if (msgText.isNotBlank()) {
                    return (msgSender.ifBlank { fallbackTitle }) to msgText
                }
            }
        }
        return fallbackTitle to fallbackBody
    }

    private fun isDuplicateRecently(pkg: String, sender: String, body: String): Boolean {
        val now = System.currentTimeMillis()
        if (recentSignatures.size > 120) {
            recentSignatures.entries.removeIf { now - it.value > DEDUP_WINDOW_MS }
        }
        val key = "$pkg|${sender.lowercase()}|${body.lowercase()}"
        val previous = recentSignatures.put(key, now)
        return previous != null && (now - previous) < DEDUP_WINDOW_MS
    }

    companion object {
        private const val DEDUP_WINDOW_MS = 60_000L
    }
}

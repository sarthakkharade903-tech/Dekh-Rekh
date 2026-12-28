package app.dekhrekh.shield

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class ScamCallWarningActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }

        setContentView(R.layout.activity_scam_call_warning)
        bindIntentDetails(intent)

        findViewById<Button>(R.id.btnCallWarningOpenApp).setOnClickListener {
            val openIntent = Intent(this, LauncherActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(ShieldConfig.BASE_URL)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            startActivity(openIntent)
            finish()
        }

        findViewById<Button>(R.id.btnCallWarningDial1930).setOnClickListener {
            startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:1930")))
        }

        findViewById<Button>(R.id.btnCallWarningDismiss).setOnClickListener {
            finish()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        bindIntentDetails(intent)
    }

    private fun bindIntentDetails(srcIntent: Intent?) {
        val caller = srcIntent?.getStringExtra(EXTRA_CALLER).orEmpty().ifBlank { "Unknown Caller" }
        val category = srcIntent?.getStringExtra(EXTRA_CATEGORY).orEmpty().ifBlank { "Reported Scam Caller" }
        val riskLevel = srcIntent?.getStringExtra(EXTRA_RISK_LEVEL).orEmpty().ifBlank { "high" }.uppercase()

        findViewById<TextView>(R.id.txtCallAlertBadge).text = "$riskLevel RISK SCAM CALL"
        findViewById<TextView>(R.id.txtScamCallerNumber).text = caller
        findViewById<TextView>(R.id.txtScamCallerCategory).text = category
    }

    companion object {
        const val EXTRA_CALLER = "extra_caller"
        const val EXTRA_CATEGORY = "extra_category"
        const val EXTRA_RISK_LEVEL = "extra_risk_level"
    }
}

package app.dekhrekh.shield

import android.Manifest
import android.annotation.SuppressLint
import android.app.role.RoleManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.widget.SwitchCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

class ShieldSetupActivity : AppCompatActivity() {

    private lateinit var switchLiveShield: SwitchCompat
    private lateinit var txtShieldMasterTitle: TextView
    private lateinit var txtShieldMasterDesc: TextView
    private lateinit var edtPairingCode: EditText
    private lateinit var txtPairingStatus: TextView
    private lateinit var txtNotifAccessStatus: TextView
    private lateinit var txtCallRoleStatus: TextView
    private lateinit var txtBatteryStatus: TextView
    private lateinit var txtPostNotifStatus: TextView
    private lateinit var txtTelemetry: TextView
    private lateinit var btnVerifyPair: Button

    private val roleLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) {
        refreshPermissionStatuses()
    }

    private val notifPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) {
        refreshPermissionStatuses()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_shield_setup)

        switchLiveShield = findViewById(R.id.switchLiveShield)
        txtShieldMasterTitle = findViewById(R.id.txtShieldMasterTitle)
        txtShieldMasterDesc = findViewById(R.id.txtShieldMasterDesc)
        edtPairingCode = findViewById(R.id.edtPairingCode)

        switchLiveShield.isChecked = !ShieldConfig.isShieldPaused(this)
        refreshPauseCardUi()
        switchLiveShield.setOnCheckedChangeListener { _, isChecked ->
            val paused = !isChecked
            ShieldConfig.setShieldPaused(this, paused)
            refreshPauseCardUi()
            refreshTelemetryText()
            Toast.makeText(
                this,
                if (paused) "Live Shield paused — pairing & permissions saved." else "Live Shield resumed!",
                Toast.LENGTH_SHORT
            ).show()
        }
        txtPairingStatus = findViewById(R.id.txtPairingStatus)
        txtNotifAccessStatus = findViewById(R.id.txtNotifAccessStatus)
        txtCallRoleStatus = findViewById(R.id.txtCallRoleStatus)
        txtBatteryStatus = findViewById(R.id.txtBatteryStatus)
        txtPostNotifStatus = findViewById(R.id.txtPostNotifStatus)
        txtTelemetry = findViewById(R.id.txtTelemetry)
        btnVerifyPair = findViewById(R.id.btnVerifyPair)

        val savedCode = ShieldConfig.getPairingCode(this)
        if (savedCode.isNotEmpty()) {
            edtPairingCode.setText(savedCode)
        }

        btnVerifyPair.setOnClickListener { handleVerifyPairing() }

        findViewById<Button>(R.id.btnOpenSettingsForToken).setOnClickListener {
            ShieldConfig.markSetupVisited(this)
            openTwaUrl(ShieldConfig.SETTINGS_URL)
        }

        findViewById<Button>(R.id.btnEnableNotifAccess).setOnClickListener {
            openNotificationAccessSettings()
        }

        findViewById<Button>(R.id.btnEnableCallRole).setOnClickListener {
            requestCallScreeningRole()
        }

        findViewById<Button>(R.id.btnDisableBatteryOpt).setOnClickListener {
            requestUnrestrictedBattery()
        }

        findViewById<Button>(R.id.btnEnablePostNotif).setOnClickListener {
            requestPostNotificationsPermission()
        }

        findViewById<Button>(R.id.btnSyncScamCache).setOnClickListener {
            if (!ShieldConfig.isPaired(this)) {
                Toast.makeText(this, "Pair your 6-digit device token first.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            txtTelemetry.text = "Syncing fraud caller directory..."
            ShieldApiClient.syncScamList(this, force = true) { success, count ->
                refreshTelemetryText()
                val msg = if (success) "Synced $count fraud callers locally." else "Sync failed — check network."
                Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
            }
        }

        findViewById<Button>(R.id.btnOpenMainDashboard).setOnClickListener {
            ShieldConfig.markSetupVisited(this)
            openTwaUrl(ShieldConfig.BASE_URL)
            finish()
        }
    }

    override fun onResume() {
        super.onResume()
        switchLiveShield.isChecked = !ShieldConfig.isShieldPaused(this)
        refreshPauseCardUi()
        refreshPermissionStatuses()
        refreshTelemetryText()
    }

    private fun refreshPauseCardUi() {
        val paused = ShieldConfig.isShieldPaused(this)
        if (paused) {
            txtShieldMasterTitle.text = "Live Background Shield: PAUSED"
            txtShieldMasterTitle.setTextColor(ContextCompat.getColor(this, R.color.shield_warn_text))
            txtShieldMasterDesc.text =
                "Background scanning is sleeping at 0% work. Your 6-digit token & Android permissions stay saved."
        } else {
            txtShieldMasterTitle.text = "Live Background Shield: ACTIVE"
            txtShieldMasterTitle.setTextColor(ContextCompat.getColor(this, R.color.shield_ok_text))
            txtShieldMasterDesc.text =
                "Monitoring WhatsApp/SMS links & unknown scam calls. Flip OFF anytime at night or between rounds."
        }
    }

    private fun handleVerifyPairing() {
        val code = edtPairingCode.text.toString().trim()
        if (code.length != 6 || !code.all { it.isDigit() }) {
            Toast.makeText(this, "Enter the 6-digit token from Settings.", Toast.LENGTH_SHORT).show()
            return
        }

        btnVerifyPair.isEnabled = false
        btnVerifyPair.text = "Verifying..."
        val model = "${Build.MANUFACTURER} ${Build.MODEL}".trim()

        ShieldApiClient.verifyPairing(this, code, model) { res ->
            btnVerifyPair.isEnabled = true
            btnVerifyPair.text = "Pair Device"
            if (res.ok) {
                refreshPermissionStatuses()
                Toast.makeText(this, "Device paired! Syncing caller shield...", Toast.LENGTH_SHORT).show()
                ShieldApiClient.syncScamList(this, force = true) { _, _ ->
                    refreshTelemetryText()
                }
            } else {
                Toast.makeText(
                    this,
                    res.error ?: "Invalid token. Generate a fresh code in Settings.",
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }

    private fun openNotificationAccessSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                val detailIntent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).apply {
                    putExtra(
                        Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                        ComponentName(this@ShieldSetupActivity, UnityNotificationListenerService::class.java).flattenToString()
                    )
                }
                startActivity(detailIntent)
                return
            } catch (_: Exception) {
                // Fall back to full list on OEM ROMs that omit detail settings
            }
        }
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    private fun requestCallScreeningRole() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = getSystemService(RoleManager::class.java)
            if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                if (roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
                    Toast.makeText(this, "Dekh-Rekh is already your Call Screening app.", Toast.LENGTH_SHORT).show()
                } else {
                    roleLauncher.launch(roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING))
                }
                return
            }
        }
        Toast.makeText(this, "Call Screening role requires Android 10+.", Toast.LENGTH_SHORT).show()
    }

    @SuppressLint("BatteryLife")
    private fun requestUnrestrictedBattery() {
        val powerManager = getSystemService(PowerManager::class.java)
        if (powerManager != null && powerManager.isIgnoringBatteryOptimizations(packageName)) {
            Toast.makeText(this, "Battery usage is already Unrestricted.", Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:$packageName")
            }
            startActivity(intent)
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }

    private fun requestPostNotificationsPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                Toast.makeText(this, "Alert notifications are enabled.", Toast.LENGTH_SHORT).show()
            } else {
                notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            Toast.makeText(this, "Alert notifications are enabled on this Android version.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun refreshPermissionStatuses() {
        if (ShieldConfig.isPaired(this)) {
            val owner = ShieldConfig.getOwnerName(this).ifBlank { "Dekh-Rekh Member" }
            val label = ShieldConfig.getDeviceLabel(this).ifBlank { "Android Phone" }
            txtPairingStatus.text = "Connected: $owner ($label)"
            txtPairingStatus.setTextColor(ContextCompat.getColor(this, R.color.shield_ok_text))
        } else {
            txtPairingStatus.text =
                "Not paired yet. Open Settings -> Companion Mobile Pairing in Dekh-Rekh to generate a 6-digit token."
            txtPairingStatus.setTextColor(ContextCompat.getColor(this, R.color.shield_warn_text))
        }

        val notifListenerOk = NotificationManagerCompat
            .getEnabledListenerPackages(this)
            .contains(packageName)
        applyStatusText(txtNotifAccessStatus, notifListenerOk, "Status: Active", "Status: Required")

        val callRoleOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getSystemService(RoleManager::class.java)?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true
        } else {
            false
        }
        applyStatusText(
            txtCallRoleStatus,
            callRoleOk,
            "Status: Active (Caller ID & Spam)",
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) "Status: Required" else "Status: Android 10+ Required"
        )

        val batteryOk = getSystemService(PowerManager::class.java)
            ?.isIgnoringBatteryOptimizations(packageName) == true
        applyStatusText(txtBatteryStatus, batteryOk, "Status: Unrestricted", "Status: Recommended")

        val postNotifOk = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        applyStatusText(txtPostNotifStatus, postNotifOk, "Status: Allowed", "Status: Required")
    }

    private fun applyStatusText(view: TextView, ok: Boolean, okText: String, warnText: String) {
        view.text = if (ok) okText else warnText
        val colorRes = if (ok) R.color.shield_ok_text else R.color.shield_warn_text
        view.setTextColor(ContextCompat.getColor(this, colorRes))
    }

    private fun refreshTelemetryText() {
        val cached = ShieldConfig.getCachedScamCount(this)
        val alerts = ShieldConfig.getAlertsSent(this)
        val calls = ShieldConfig.getCallsScreened(this)
        val state = if (ShieldConfig.isShieldPaused(this)) "Paused" else "Active"
        txtTelemetry.text = "Shield: $state • Cached Callers: $cached • Calls Screened: $calls • Alerts: $alerts"
    }

    private fun openTwaUrl(url: String) {
        val intent = Intent(this, LauncherActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse(url)
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        startActivity(intent)
    }
}

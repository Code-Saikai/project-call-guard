package jp.codesaikai.callguard

import android.Manifest
import android.app.role.RoleManager
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

/**
 * 最初に開く画面。必要な許可を順にお願いする。
 * 1. 「発信者番号・迷惑電話アプリ」の役割（着信番号を受け取るため）
 * 2. 電話帳・通話状態・通知の権限
 */
class MainActivity : AppCompatActivity() {

    private lateinit var status: TextView

    private val roleRequest = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { refresh() }
    private val permissionRequest = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh() }

    private val permissions = arrayOf(
        Manifest.permission.READ_CONTACTS,
        Manifest.permission.READ_PHONE_STATE,
        Manifest.permission.POST_NOTIFICATIONS,
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Notifier.createChannels(this)

        status = TextView(this).apply { textSize = 20f }
        val roleButton = Button(this).apply {
            text = "着信のチェックを許可する"
            textSize = 20f
            setOnClickListener {
                val rm = getSystemService(RoleManager::class.java)
                roleRequest.launch(rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING))
            }
        }
        val permButton = Button(this).apply {
            text = "電話帳・通知の利用を許可する"
            textSize = 20f
            setOnClickListener { permissionRequest.launch(permissions) }
        }
        setContentView(
            LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER
                setPadding(48, 48, 48, 48)
                addView(status)
                addView(roleButton)
                addView(permButton)
            },
        )
        refresh()
    }

    private fun refresh() {
        val rm = getSystemService(RoleManager::class.java)
        val hasRole = rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
        val hasPerms = permissions.all { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
        status.text = when {
            hasRole && hasPerms -> "🛡️ 詐欺電話チェック 作動中\n知らない番号から電話があると、画面でお知らせします。"
            else -> "下のボタンから許可をお願いします。\n" +
                (if (hasRole) "✅" else "⬜") + " 着信のチェック\n" +
                (if (hasPerms) "✅" else "⬜") + " 電話帳・通知"
        }
    }
}

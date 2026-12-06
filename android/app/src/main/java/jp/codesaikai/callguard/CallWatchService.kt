package jp.codesaikai.callguard

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager

/**
 * 着信から通話終了までのあいだ常駐し、通話の経過時間に応じて警告を出す。
 * 通話状態は TelephonyCallback で受け取る（READ_PHONE_STATE 権限が必要）。
 */
class CallWatchService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var number: String? = null
    private var offHookAt: Long? = null
    private var lastWarned: Pair<Reason, Level>? = null
    private lateinit var telephony: TelephonyManager

    private val callback = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
        override fun onCallStateChanged(state: Int) {
            when (state) {
                TelephonyManager.CALL_STATE_OFFHOOK -> if (offHookAt == null) {
                    offHookAt = SystemClock.elapsedRealtime()
                    handler.post(tick)
                }
                TelephonyManager.CALL_STATE_IDLE -> stopSelf() // 通話終了・不在着信
            }
        }
    }

    private val tick = object : Runnable {
        override fun run() {
            val start = offHookAt ?: return
            val elapsedSec = (SystemClock.elapsedRealtime() - start) / 1000
            val verdict = Judges.create(this@CallWatchService).judgeDuring(number, elapsedSec)
            if (verdict != null && lastWarned != verdict.reason to verdict.level) {
                lastWarned = verdict.reason to verdict.level
                Notifier.showDuring(this@CallWatchService, number, verdict)
                if (verdict.notifyFamily) FamilyNotifier.send(this@CallWatchService, number, verdict)
            }
            handler.postDelayed(this, 15_000)
        }
    }

    override fun onCreate() {
        super.onCreate()
        telephony = getSystemService(TelephonyManager::class.java)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        number = intent?.getStringExtra(EXTRA_NUMBER)
        startForeground(
            Notifier.WATCH_ID,
            Notifier.watching(this),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
        )
        telephony.registerTelephonyCallback(mainExecutor, callback)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        telephony.unregisterTelephonyCallback(callback)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val EXTRA_NUMBER = "number"

        fun start(context: Context, number: String?) {
            val intent = Intent(context, CallWatchService::class.java).putExtra(EXTRA_NUMBER, number)
            context.startForegroundService(intent)
        }
    }
}

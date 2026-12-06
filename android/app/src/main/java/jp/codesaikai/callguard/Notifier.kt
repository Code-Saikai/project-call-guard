package jp.codesaikai.callguard

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** 警告の通知。危険は音・振動つきで画面上部に大きく出す */
object Notifier {
    const val WATCH_ID = 1
    private const val ALERT_ID = 2

    private const val CH_DANGER = "danger"
    private const val CH_CAUTION = "caution"
    private const val CH_WATCH = "watch"

    fun createChannels(context: Context) {
        val nm = context.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannels(
            listOf(
                NotificationChannel(CH_DANGER, "危険な電話", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(CH_CAUTION, "注意が必要な電話", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(CH_WATCH, "通話の見守り中", NotificationManager.IMPORTANCE_MIN),
            ),
        )
    }

    fun showIncoming(context: Context, number: String?, v: Verdict) = show(context, number, v)

    fun showDuring(context: Context, number: String?, v: Verdict) = show(context, number, v)

    fun watching(context: Context): Notification =
        NotificationCompat.Builder(context, CH_WATCH)
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentTitle("詐欺電話チェック 作動中")
            .setOngoing(true)
            .build()

    private fun show(context: Context, number: String?, v: Verdict) {
        if (context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val who = if (CallJudge.isHidden(number)) "非通知" else number
        val n = NotificationCompat.Builder(context, if (v.level == Level.DANGER) CH_DANGER else CH_CAUTION)
            .setSmallIcon(android.R.drawable.stat_sys_warning)
            .setContentTitle(v.title)
            .setContentText("$who：${v.message}")
            .setStyle(NotificationCompat.BigTextStyle().bigText("$who\n${v.message}"))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setColor(if (v.level == Level.DANGER) 0xFFC5221F.toInt() else 0xFFB26A00.toInt())
            .build()
        NotificationManagerCompat.from(context).notify(ALERT_ID, n)
    }
}

/**
 * 家族への通知。デモでは何も送らない。
 * 実装するときは LINE Messaging API などを使い、送り先と同意の確認を必ず行うこと。
 */
object FamilyNotifier {
    @Suppress("UNUSED_PARAMETER")
    fun send(context: Context, number: String?, v: Verdict) {
        // TODO: 家族の連絡先へ送る
    }
}

package jp.codesaikai.callguard

import android.telecom.Call
import android.telecom.CallScreeningService

/**
 * 着信のたびに Android から呼ばれ、番号を判定して警告の通知を出す。
 * Android 10 以降、この役割のアプリには「電話帳にない番号」からの着信だけが渡される。
 *
 * 着信そのものは止めない（判断は本人に任せ、画面で知らせるだけ）。
 */
class GuardScreeningService : CallScreeningService() {

    override fun onScreenCall(details: Call.Details) {
        // 着信だけを対象にする（発信は判定しない）
        if (details.callDirection != Call.Details.DIRECTION_INCOMING) {
            respondToCall(details, CallResponse.Builder().build())
            return
        }

        val number: String? = details.handle?.schemeSpecificPart
        val judge = Judges.create(this)
        val verdict = judge.judgeIncoming(number)

        if (verdict.level != Level.SAFE) {
            Notifier.showIncoming(this, number, verdict)
        }
        // 通話が始まったら経過時間を測る
        CallWatchService.start(this, number)

        // 着信は通常どおり鳴らす
        respondToCall(details, CallResponse.Builder().build())
    }
}

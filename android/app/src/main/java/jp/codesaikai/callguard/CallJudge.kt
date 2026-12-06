package jp.codesaikai.callguard

import java.text.Normalizer

// 電話の判定ルール。Web デモの src/core/judge.ts と同じ内容にそろえてある。
// どちらかを変えたら、もう一方とテスト（tests/judge.test.ts / CallJudgeTest.kt）も直すこと。

enum class Level { SAFE, CAUTION, DANGER }

enum class Reason { BLOCKED, CONTACT, HIDDEN, INTERNATIONAL, IP_PHONE, TOLL_FREE, UNKNOWN, LONG_UNKNOWN, LONG_CALL }

data class Settings(
    val unknownCautionSec: Long = 3 * 60,
    val unknownDangerSec: Long = 10 * 60,
    val longCallSec: Long = 30 * 60,
)

data class Verdict(
    val level: Level,
    val reason: Reason,
    val title: String,
    val message: String,
    val contactName: String? = null,
    val notifyFamily: Boolean = false,
)

/**
 * @param lookupContact 番号から電話帳の名前を探す関数（見つからなければ null）。
 *                      テストでは Map を、実機では ContactsContract を使う。
 */
class CallJudge(
    private val lookupContact: (String) -> String?,
    private val blocklist: Set<String> = emptySet(),
    var settings: Settings = Settings(),
) {
    fun judgeIncoming(raw: String?): Verdict {
        val hidden = isHidden(raw)
        val n = normalizeNumber(raw.orEmpty())

        if (!hidden && blocklist.any { normalizeNumber(it) == n }) {
            return Verdict(Level.DANGER, Reason.BLOCKED, "迷惑電話として登録された番号です", "出ないでください。")
        }
        val name = if (hidden) null else lookupContact(raw!!)
        if (name != null) {
            return Verdict(Level.SAFE, Reason.CONTACT, "${name}さんからの電話です", "電話帳に登録されている相手です。", contactName = name)
        }
        if (hidden) {
            return Verdict(Level.DANGER, Reason.HIDDEN, "番号を通知していない電話です", "知り合いなら番号を通知してかけ直してもらいましょう。")
        }
        if (n.startsWith("+") || n.startsWith("010")) {
            return Verdict(Level.DANGER, Reason.INTERNATIONAL, "海外からの電話です", "心当たりがなければ出ないでください。")
        }
        if (n.startsWith("050")) {
            return Verdict(Level.CAUTION, Reason.IP_PHONE, "インターネット回線の電話です（050）", "詐欺に使われることがある番号です。用件をよく確かめましょう。")
        }
        if (Regex("^(0120|0800|0570)").containsMatchIn(n)) {
            return Verdict(Level.CAUTION, Reason.TOLL_FREE, "営業・勧誘の電話かもしれません", "必要のない契約や支払いの話には応じないでください。")
        }
        return Verdict(Level.CAUTION, Reason.UNKNOWN, "電話帳にない番号です", "名前と用件を確かめ、お金の話が出たら一度切りましょう。")
    }

    /** 通話中の判定。出すべき警告がなければ null */
    fun judgeDuring(raw: String?, elapsedSec: Long): Verdict? {
        val known = !isHidden(raw) && lookupContact(raw!!) != null
        val s = settings
        if (!known && elapsedSec >= s.unknownDangerSec) {
            return Verdict(
                Level.DANGER, Reason.LONG_UNKNOWN,
                "知らない相手と${elapsedSec / 60}分以上話しています",
                "お金・カード・暗証番号の話なら詐欺です。今すぐ電話を切ってください。家族にお知らせしました。",
                notifyFamily = true,
            )
        }
        if (!known && elapsedSec >= s.unknownCautionSec) {
            return Verdict(
                Level.CAUTION, Reason.LONG_UNKNOWN,
                "知らない相手と${elapsedSec / 60}分以上話しています",
                "お金・カード・暗証番号の話が出たら、一度切って家族に相談しましょう。",
            )
        }
        if (elapsedSec >= s.longCallSec) {
            return Verdict(Level.CAUTION, Reason.LONG_CALL, "${elapsedSec / 60}分以上話しています", "長電話になっています。")
        }
        return null
    }

    companion object {
        /** 比較用に番号をそろえる（記号を除き、+81 を 0 に） */
        fun normalizeNumber(raw: String): String {
            val s = Normalizer.normalize(raw, Normalizer.Form.NFKC).replace(Regex("[\\s\\-()（）.]"), "")
            return if (s.startsWith("+81")) "0" + s.substring(3).removePrefix("0") else s
        }

        fun isHidden(raw: String?): Boolean {
            val s = raw?.trim()?.lowercase() ?: return true
            return s.isEmpty() || s in setOf("非通知", "anonymous", "private", "unknown")
        }
    }
}

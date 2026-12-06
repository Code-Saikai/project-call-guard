package jp.codesaikai.callguard

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract

/** 実機用の CallJudge を作る（電話帳は ContactsContract から引く） */
object Judges {

    // TODO: 迷惑電話リストと設定は、画面から編集して保存できるようにする
    private val blocklist = setOf<String>()

    fun create(context: Context): CallJudge = CallJudge(
        lookupContact = { number -> lookupContactName(context, number) },
        blocklist = blocklist,
    )

    private fun lookupContactName(context: Context, number: String): String? {
        if (context.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null
        val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
        context.contentResolver.query(uri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) return c.getString(0)
        }
        return null
    }
}

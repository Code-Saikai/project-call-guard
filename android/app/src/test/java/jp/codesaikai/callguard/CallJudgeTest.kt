package jp.codesaikai.callguard

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

// tests/judge.test.ts と同じ内容を確かめる
class CallJudgeTest {
    private val contacts = mapOf("09000001111" to "娘のさくら")
    private val judge = CallJudge(
        lookupContact = { contacts[CallJudge.normalizeNumber(it)] },
        blocklist = setOf("03-0000-9999"),
    )

    @Test fun normalize() {
        assertEquals("09000001111", CallJudge.normalizeNumber("+81 90-0000-1111"))
        assertEquals("09000001111", CallJudge.normalizeNumber("０９０－００００－１１１１"))
    }

    @Test fun incoming() {
        val cases = mapOf(
            "090-0000-1111" to Reason.CONTACT,
            "03-0000-9999" to Reason.BLOCKED,
            "非通知" to Reason.HIDDEN,
            "+1-555-0100" to Reason.INTERNATIONAL,
            "050-0000-7777" to Reason.IP_PHONE,
            "0120-000-000" to Reason.TOLL_FREE,
            "070-0000-5555" to Reason.UNKNOWN,
        )
        for ((num, reason) in cases) assertEquals(num, reason, judge.judgeIncoming(num).reason)
        assertEquals(Reason.HIDDEN, judge.judgeIncoming(null).reason)
    }

    @Test fun during() {
        assertNull(judge.judgeDuring("070-0000-5555", 179))
        assertEquals(Level.CAUTION, judge.judgeDuring("070-0000-5555", 180)?.level)
        assertTrue(judge.judgeDuring("070-0000-5555", 600)!!.notifyFamily)
        assertNull(judge.judgeDuring("090-0000-1111", 600))
        assertEquals(Reason.LONG_CALL, judge.judgeDuring("090-0000-1111", 1800)?.reason)
    }
}

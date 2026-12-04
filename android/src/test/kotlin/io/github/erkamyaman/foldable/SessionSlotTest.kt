package io.github.erkamyaman.foldable

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SessionSlotTest {

    @Test
    fun startedSessionIsCurrentAndStopReturnsIt() {
        val slot = SessionSlot<String>()
        slot.begin()
        assertTrue(slot.started("a"))
        assertEquals("a", slot.current)
        assertEquals("a", slot.stop())
        assertNull(slot.current)
    }

    @Test
    fun stopWhilePendingClosesTheSessionOnceItStarts() {
        val slot = SessionSlot<String>()
        slot.begin()
        assertNull(slot.stop())
        assertFalse(slot.started("a"))
        assertNull(slot.current)
    }

    @Test
    fun stopWithNothingPendingDoesNotAffectTheNextStart() {
        val slot = SessionSlot<String>()
        assertNull(slot.stop())
        slot.begin()
        assertTrue(slot.started("a"))
        assertEquals("a", slot.current)
    }

    @Test
    fun aNewStartForgetsAnEarlierStop() {
        val slot = SessionSlot<String>()
        slot.begin()
        slot.stop()
        slot.begin()
        assertTrue(slot.started("a"))
    }

    @Test
    fun rejectedStartDoesNotClearTheLiveSession() {
        val slot = SessionSlot<String>()
        slot.begin()
        slot.started("live")
        slot.begin()
        assertFalse(slot.ended(null))
        assertEquals("live", slot.current)
        assertEquals("live", slot.stop())
    }

    @Test
    fun endedClearsOnlyTheSessionItOwns() {
        val slot = SessionSlot<String>()
        slot.begin()
        slot.started("a")
        assertFalse(slot.ended("b"))
        assertEquals("a", slot.current)
        assertTrue(slot.ended("a"))
        assertNull(slot.current)
    }

    @Test
    fun aSessionClosedByStopIsNotReportedAsEndedAgain() {
        val slot = SessionSlot<String>()
        slot.begin()
        slot.started("a")
        slot.stop()
        assertFalse(slot.ended("a"))
    }

    @Test
    fun aStartThatEndsWithoutASessionClearsThePendingStop() {
        val slot = SessionSlot<String>()
        slot.begin()
        slot.stop()
        slot.ended(null)
        slot.begin()
        assertTrue(slot.started("a"))
    }

    @Test
    fun pendingLastsFromBeginUntilTheStartSettles() {
        val slot = SessionSlot<String>()
        assertFalse(slot.pending)
        slot.begin()
        assertTrue(slot.pending)
        slot.started("a")
        assertFalse(slot.pending)
        slot.begin()
        slot.ended(null)
        assertFalse(slot.pending)
    }
}

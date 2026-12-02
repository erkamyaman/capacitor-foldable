package io.github.erkamyaman.foldable

internal class SessionSlot<T : Any> {
    var current: T? = null
        private set
    private var pending = false
    private var stopRequested = false

    fun begin() {
        pending = true
        stopRequested = false
    }

    /** `false` when a stop arrived while the start was pending: the caller closes the session. */
    fun started(session: T): Boolean {
        pending = false
        if (stopRequested) {
            stopRequested = false
            return false
        }
        current = session
        return true
    }

    /** `true` when [session] was the live session. A start that never got a session owns nothing. */
    fun ended(session: T?): Boolean {
        if (session == null) {
            pending = false
            stopRequested = false
            return false
        }
        if (current !== session) return false
        current = null
        return true
    }

    fun stop(): T? {
        stopRequested = pending
        val session = current
        current = null
        return session
    }
}

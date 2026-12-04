package io.github.erkamyaman.foldable

internal class SessionSlot<T : Any> {
    var current: T? = null
        private set
    var pending = false
        private set
    private var stopRequested = false

    fun begin() {
        pending = true
        stopRequested = false
    }

    fun started(session: T): Boolean {
        pending = false
        if (stopRequested) {
            stopRequested = false
            return false
        }
        current = session
        return true
    }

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

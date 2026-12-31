package io.github.erkamyaman.foldable

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DualScreenUrlTest {

    private val appUrl = "https://localhost"

    @Test
    fun allowsSameOriginAndRelativeUrls() {
        assertEquals("https://localhost/panel", resolveDualScreenUrl("/panel", appUrl))
        assertEquals("https://localhost/panel?tab=2#top", resolveDualScreenUrl("panel?tab=2#top", appUrl))
        assertEquals("https://localhost/panel", resolveDualScreenUrl("https://localhost/panel", appUrl))
        assertEquals("https://localhost:443/panel", resolveDualScreenUrl("https://localhost:443/panel", appUrl))
        assertTrue(isSameAppOrigin("https://localhost/panel", appUrl))
    }

    @Test
    fun allowsDataUrlsCaseInsensitively() {
        val lower = "data:text/html,<h1>Dual Screen</h1>"
        val upper = "DATA:text/html,<h1>Dual Screen</h1>"
        assertEquals(lower, resolveDualScreenUrl(lower, appUrl))
        assertEquals(upper, resolveDualScreenUrl(upper, appUrl))
    }

    @Test
    fun blocksBackslashAndUserInfoOriginBypass() {
        assertNull(resolveDualScreenUrl("https://evil.com\\@localhost/path", appUrl))
        assertNull(resolveDualScreenUrl("https://evil.com@localhost/path", appUrl))
        assertNull(resolveDualScreenUrl("//evil.com/path", appUrl))
        assertFalse(isSameAppOrigin("https://evil.com\\@localhost/path", appUrl))
        assertFalse(isSameAppOrigin("https://evil.com@localhost/path", appUrl))
    }

    @Test
    fun blocksCrossOriginUnsupportedSchemesAndMalformedUrls() {
        assertNull(resolveDualScreenUrl("https://example.com/panel", appUrl))
        assertNull(resolveDualScreenUrl("http://localhost/panel", appUrl))
        assertNull(resolveDualScreenUrl("https://localhost:8443/panel", appUrl))
        assertNull(resolveDualScreenUrl("javascript:alert(1)", appUrl))
        assertNull(resolveDualScreenUrl("https://[invalid", appUrl))
        assertNull(resolveDualScreenUrl("", appUrl))
        assertNull(resolveDualScreenUrl("https://localhost/panel", null))
        assertFalse(isSameAppOrigin("https://localhost/panel", null))
    }
}

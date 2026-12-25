package com.familycooking.tracker.photos

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.mock.web.MockHttpServletRequest

class PhotoExceptionHandlerTest {
    @Test
    fun `each photo problem keeps its documented HTTP status and code`() {
        val documented = mapOf(
            "INVALID_PHOTO" to 400, "PHOTO_NOT_FOUND" to 404, "PHOTO_CONFLICT" to 409,
            "PHOTO_TOO_LARGE" to 413, "UNSUPPORTED_PHOTO" to 415, "PHOTO_UNAVAILABLE" to 503,
        )
        val actual = PhotoProblem.entries.associate {
            val response = PhotoExceptionHandler().photo(PhotoException(it, "message"), MockHttpServletRequest())
            response.body!!.code to response.statusCode.value()
        }
        assertEquals(documented, actual)
    }
}

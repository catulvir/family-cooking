package com.familycooking.tracker.photos

/** What went wrong. The names are the API's error codes; PhotoExceptionHandler chooses the HTTP status. */
enum class PhotoProblem { INVALID_PHOTO, UNSUPPORTED_PHOTO, PHOTO_TOO_LARGE, PHOTO_CONFLICT, PHOTO_NOT_FOUND, PHOTO_UNAVAILABLE }

class PhotoException(val problem: PhotoProblem, message: String) : RuntimeException(message)

fun photoUnavailable(): Nothing = throw PhotoException(PhotoProblem.PHOTO_UNAVAILABLE, "Photos are temporarily unavailable. Please try again later.")
fun photoConflict(message: String = "The photo changed. Refresh it before trying again."): Nothing = throw PhotoException(PhotoProblem.PHOTO_CONFLICT, message)
fun photoMissing(): Nothing = throw PhotoException(PhotoProblem.PHOTO_NOT_FOUND, "Photo or parent not found.")
fun invalidPhoto(): Nothing = throw PhotoException(PhotoProblem.INVALID_PHOTO, "Choose a complete, valid JPEG, PNG, or HEIC image.")
fun unsupportedPhoto(): Nothing = throw PhotoException(PhotoProblem.UNSUPPORTED_PHOTO, "Choose a JPEG, non-animated PNG, or still HEIC/HEIF image.")
fun oversizedPhoto(): Nothing = throw PhotoException(PhotoProblem.PHOTO_TOO_LARGE, "Use an image up to 5 MiB and 24 megapixels.")

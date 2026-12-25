package com.familycooking.tracker.photos

import java.io.InputStream
import java.util.UUID

const val MAX_PHOTO_BYTES = 5 * 1024 * 1024
const val MAX_PHOTO_PIXELS = 24_000_000L

enum class PhotoKind(val column: String, val table: String) {
    DISH("dish_id", "dishes"), RECIPE("recipe_id", "recipes"), AVATAR("user_id", "app_users")
}

data class PhotoParent(val kind: PhotoKind, val id: UUID)

/** An image sent by a member, independent of how it arrived. */
class PhotoUpload(val contentType: String?, val size: Long, val open: () -> InputStream)

data class PhotoDerivative(val bytes: ByteArray, val width: Int, val height: Int)
data class ProcessedPhoto(val detail: PhotoDerivative, val thumbnail: PhotoDerivative, val sourceHash: String)

data class PhotoRecord(
    val id: UUID, val slotId: UUID, val operationId: UUID, val bucket: String,
    val detailKey: String, val thumbnailKey: String,
    val width: Int, val height: Int, val thumbnailWidth: Int, val thumbnailHeight: Int,
    val detailBytes: Int, val thumbnailBytes: Int, val state: String,
) {
    fun summary() = PhotoSummary(id, width, height, thumbnailWidth, thumbnailHeight)
}

data class PhotoOperation(
    val id: UUID, val slotId: UUID, val actorId: UUID, val kind: String, val fingerprint: String,
    val expectedPhotoId: UUID?, val status: String, val resultPhotoId: UUID?, val expired: Boolean,
)

data class UploadReservation(val photo: PhotoRecord, val replay: Boolean)

package com.familycooking.tracker.photos

import com.fasterxml.jackson.annotation.JsonProperty
import java.util.UUID

data class PhotoMutationRequest(
    val operationId: UUID,
    @param:JsonProperty(required = true) val expectedPhotoId: UUID?,
)

data class PhotoSummary(val id: UUID, val width: Int, val height: Int, val thumbnailWidth: Int, val thumbnailHeight: Int)
data class PhotoResult(val photo: PhotoSummary?)
data class PhotoStorageStatus(val enabled: Boolean, val ready: Boolean)

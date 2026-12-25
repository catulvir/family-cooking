package com.familycooking.tracker.photos

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/** Photo metadata for other modules' responses. Database only: never contacts Storage. */
@Service
@Transactional(readOnly = true)
class PhotoReferenceService(private val repository: PhotoRepository, private val properties: PhotoProperties) {
    fun findAll(kind: PhotoKind, parents: Set<UUID>): Map<UUID, PhotoSummary> =
        if (properties.enabled) repository.currentForAll(kind, parents).mapValues { it.value.summary() } else emptyMap()

    fun find(kind: PhotoKind, parent: UUID): PhotoSummary? = findAll(kind, setOf(parent))[parent]
}

package com.familycooking.tracker.users

import com.familycooking.tracker.photos.PhotoKind
import com.familycooking.tracker.photos.PhotoReferenceService
import com.familycooking.tracker.photos.PhotoSummary
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/** What members may see about each other. Deliberately excludes email, role, and status. */
data class MemberSummary(val id: UUID, val displayName: String?, val avatar: PhotoSummary?)

/** Shared identity for other modules' responses. Uses at most two queries for any number of members. */
@Service
@Transactional(readOnly = true)
class MemberReferenceService(private val repository: MemberReferenceRepository, private val photos: PhotoReferenceService) {
    fun findAll(ids: Set<UUID>): Map<UUID, MemberSummary> {
        val avatars = photos.findAll(PhotoKind.AVATAR, ids)
        return repository.displayNames(ids).mapValues { (id, name) -> MemberSummary(id, name, avatars[id]) }
    }

    fun find(id: UUID): MemberSummary? = findAll(setOf(id))[id]
}

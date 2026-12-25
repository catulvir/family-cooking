package com.familycooking.tracker.photos

import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import java.util.UUID

/** Who may see or change a photo. */
@Service
class PhotoAccess(private val repository: PhotoAccessRepository) {
    fun check(actor: UUID, parent: PhotoParent, edit: Boolean, lock: Boolean = false) {
        val role = repository.activeRole(actor, lock) ?: throw AccessDeniedException("Active account required")
        val owner = repository.owner(parent, lock) ?: photoMissing()
        if (edit && owner != actor && (parent.kind == PhotoKind.AVATAR || role != "ADMIN")) {
            throw AccessDeniedException("You cannot change this photo")
        }
    }
}

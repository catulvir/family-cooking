package com.familycooking.tracker.users

import com.familycooking.tracker.photos.PhotoKind
import com.familycooking.tracker.photos.PhotoReferenceService
import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class ProfileService(private val repository: ProfileRepository, private val photos: PhotoReferenceService) {
    @Transactional(readOnly = true)
    fun get(userId: UUID): ProfileResponse =
        repository.find(userId)?.let { ProfileResponse(it.email, it.displayName, it.version, photos.find(PhotoKind.AVATAR, userId)) }
            ?: throw AccessDeniedException("Account unavailable")

    @Transactional
    fun update(userId: UUID, input: ProfileInput): ProfileResponse {
        // Validation has already required a version.
        if (!repository.updateIfVersionMatches(userId, input.displayName, input.version!!)) throw ProfileConflictException()
        return get(userId)
    }
}

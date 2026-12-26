package com.familycooking.tracker.auth.api

import com.familycooking.tracker.photos.PhotoSummary
import com.familycooking.tracker.users.AppUser
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.util.UUID

data class LoginRequest(
    @field:Email val email: String,
    @field:NotBlank val password: String,
)

data class ChangePasswordRequest(
    @field:NotBlank val currentPassword: String,
    @field:Size(min = 12, max = 128) val newPassword: String,
)

data class CurrentUserResponse(
    val email: String,
    val role: String,
    val status: String,
    val mustChangePassword: Boolean,
    val displayName: String?,
    val id: UUID,
    val avatar: PhotoSummary?,
)

fun AppUser.toCurrentUserResponse(avatar: PhotoSummary?) = CurrentUserResponse(
    email = email,
    role = role.name,
    status = status.name,
    mustChangePassword = mustChangePassword,
    displayName = displayName,
    id = id,
    avatar = avatar,
)

package com.familycooking.tracker.users

import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Repository
import java.util.UUID

data class ProfileRecord(val email: String, val displayName: String?, val version: Long)

@Repository
class ProfileRepository(private val jdbc: JdbcTemplate) {
    fun find(id: UUID): ProfileRecord? = jdbc.query(
        "SELECT email, display_name, profile_version FROM app_users WHERE id = ?",
        { row, _ -> ProfileRecord(row.getString("email"), row.getString("display_name"), row.getLong("profile_version")) },
        id,
    ).singleOrNull()

    /** False when the profile is no longer at [version]. */
    fun update(id: UUID, displayName: String?, version: Long): Boolean = jdbc.update(
        """UPDATE app_users SET display_name = ?, profile_version = profile_version + 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND profile_version = ?""",
        displayName, id, version,
    ) == 1
}

package com.familycooking.tracker.photos

import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
class PhotoAccessRepository(private val jdbc: JdbcTemplate) {
    /** The role of an account that may use the app, or null. A lock holds it unchanged for the transaction. */
    fun activeRole(actor: UUID, lock: Boolean): String? = jdbc.query(
        """SELECT role FROM app_users WHERE id = ? AND status = 'ACTIVE'
           AND must_change_password = false AND password_hash IS NOT NULL ${if (lock) "FOR SHARE" else ""}""",
        { row, _ -> row.getString("role") }, actor,
    ).singleOrNull()

    fun owner(parent: PhotoParent, lock: Boolean): UUID? {
        val column = if (parent.kind == PhotoKind.AVATAR) "id" else "created_by"
        return jdbc.query(
            "SELECT $column FROM ${parent.kind.table} WHERE id = ? ${if (lock) "FOR SHARE" else ""}",
            { row, _ -> row.getObject(column, UUID::class.java) }, parent.id,
        ).singleOrNull()
    }
}

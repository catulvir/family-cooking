package com.familycooking.tracker.users

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
class MemberReferenceRepository(private val jdbc: NamedParameterJdbcTemplate) {
    fun displayNames(ids: Set<UUID>): Map<UUID, String?> =
        if (ids.isEmpty()) emptyMap()
        else jdbc.query("SELECT id, display_name FROM app_users WHERE id IN (:ids)", mapOf("ids" to ids)) { row, _ ->
            row.getObject("id", UUID::class.java) to row.getString("display_name")
        }.toMap()
}

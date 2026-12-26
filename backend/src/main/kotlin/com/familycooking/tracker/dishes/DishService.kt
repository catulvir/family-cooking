package com.familycooking.tracker.dishes

import com.familycooking.tracker.auth.AppUserPrincipal
import com.familycooking.tracker.dishes.api.DishRequest
import com.familycooking.tracker.dishes.api.DishResponse
import com.familycooking.tracker.dishes.api.toResponse
import com.familycooking.tracker.photos.PhotoKind
import com.familycooking.tracker.photos.PhotoReferenceService
import com.familycooking.tracker.recipes.RecipeReferenceService
import com.familycooking.tracker.users.MemberReferenceService
import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

class DishNotFoundException : RuntimeException("Dish not found")

@Service
@Transactional(readOnly = true)
class DishService(
    private val repository: DishRepository,
    private val recipes: RecipeReferenceService,
    private val photos: PhotoReferenceService,
    private val members: MemberReferenceService,
) {
    fun list(actor: AppUserPrincipal): List<DishResponse> {
        val dishes = repository.findAllOrdered()
        val references = recipes.findAll(dishes.mapNotNull { it.recipeId }.toSet())
        val images = photos.findAll(PhotoKind.DISH, dishes.map { it.id }.toSet())
        val creators = members.findAll(dishes.map { it.createdBy }.toSet())
        return dishes.map { it.toResponse(canEdit(it, actor), references[it.recipeId], images[it.id], creators[it.createdBy]) }
    }

    fun get(id: UUID, actor: AppUserPrincipal): DishResponse =
        find(id).let { it.toResponse(canEdit(it, actor), recipes.requireExisting(it.recipeId), photo(it), creator(it)) }

    @Transactional
    fun create(request: DishRequest, actor: AppUserPrincipal): DishResponse {
        val recipe = recipes.requireExisting(request.recipeId)
        return repository.save(
            Dish(
                name = request.name,
                preparedOn = request.preparedOn,
                location = request.location,
                notes = request.notes,
                createdBy = actor.id,
                recipeId = recipe?.id,
            ),
        ).let { it.toResponse(true, recipe, creator = creator(it)) }
    }

    @Transactional
    fun update(id: UUID, request: DishRequest, actor: AppUserPrincipal): DishResponse {
        val dish = find(id)
        if (!canEdit(dish, actor)) throw AccessDeniedException("You cannot edit this dish")
        val recipe = recipes.requireExisting(if (request.recipeIdProvided) request.recipeId else dish.recipeId)
        dish.name = request.name
        dish.preparedOn = request.preparedOn
        dish.location = request.location
        dish.notes = request.notes
        dish.updatedAt = Instant.now()
        dish.recipeId = recipe?.id
        return dish.toResponse(true, recipe, photo(dish), creator(dish))
    }

    private fun photo(dish: Dish) = photos.find(PhotoKind.DISH, dish.id)

    private fun creator(dish: Dish) = members.find(dish.createdBy)

    private fun find(id: UUID): Dish = repository.findById(id).orElseThrow { DishNotFoundException() }

    private fun canEdit(dish: Dish, actor: AppUserPrincipal): Boolean =
        dish.createdBy == actor.id || actor.authorities.any { it.authority == "ROLE_ADMIN" }
}

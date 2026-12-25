# Milestone 7.4 — Recipe photos

Implemented locally on 2026-12-26, on top of `316ca6c` (7.3). Next: **7.5 — Avatars and shared identity**. No commit, push, deployment, or hosted configuration change was performed as part of this slice.

## Delivered

- **Recipe detail:** the recipe's creator and administrators can add, replace, and remove its photo, with the same preview, confirmation, retry, and conflict behaviour as meals. Other members only see it.
- **Recipe library:** each recipe has a thumbnail or a placeholder icon. Photo changes appear without reloading the list, so search, filters, sorting, and page are kept.
- **Recipe opened from a meal:** shows the photo without actions. This view was already read-only.
- **Separate from text:** a photo change does not alter the recipe version, and saving text does not alter the photo. A selected file and an unsaved recipe draft both survive navigation.
- **Separate from meals:** a meal linked to or recorded from a recipe does not receive the recipe's photo.

## API and backend changes

Recipe list items and recipe details have a new nullable `photo`, in the same summary shape as meals. One query covers a list page, and Storage is never contacted. No migration, dependency, or environment variable was added.

## Frontend changes

- `MealPhoto.tsx` became `PhotoEditor.tsx`, shared by meals and recipes.
- `usePhotoChanges` now recognises data loaded after its last known result. Previously, if a member removed a photo and someone else then added one, the new photo could stay hidden until the page was reloaded. This also corrects meals.

## Verification performed

Run on Linux with JDK 21, Node 22, PostgreSQL 17/Testcontainers, and the pinned photo codecs, on a copy of this branch. The project targets Node 24.

- The new backend test and all seven new frontend tests failed before the implementation.
- Backend: all **84 tests passed, zero skipped**, across two runs. The full `mvn clean verify` passed 80; four HEIC checks failed because `PHOTO_HEIC_PYTHON` was not set in that shell. With it set, both affected classes passed completely (21 tests).
- **107 focused frontend tests passed**: RecipePhotos, MealPhotos, photoLoader, Recipes, RecipeDiscovery, RecipeTags, MealRecipeLinks, and Journal.
- Lint, format check, TypeScript, and production build passed.

## Deferred or unverified

- Full frontend suite, browser review, responsive layout, 200% zoom, and real devices: deferred to **7.6**, per AGENTS.md.
- Recipe photos have not been exercised against live Storage. The phone-sized HEIC and thumbnail reloading notes in the [7.3 handoff](milestone-7.3-handoff.md) also apply here.

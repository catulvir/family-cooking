# Milestone 7.5 — Avatars and shared identity

Implemented locally on 2026-12-26, on top of `62310d2` (7.4). Next: **7.6 — Integrated verification and handoff**. No commit, push, deployment, or hosted configuration change was performed as part of this slice.

## Delivered

- **Profile:** a member can add, replace, and remove their own avatar, with the same preview, confirmation, retry, and conflict behaviour as meal and recipe photos. The preview and saved image are round.
- **Separate from the name:** avatar changes have their own buttons and status. A failed avatar change keeps the previous avatar, the selected file, and an unsaved name.
- **Account button:** shows the avatar, otherwise initials, otherwise a generic person icon. Its accessible name is still "Account".
- **Meal and recipe details:** show "Added by" with the creator's name and avatar. A creator without a display name appears as "Family member"; emails are never shown or sent to other members.
- **Immediate refresh:** after a member changes their own name or avatar, the Account button and their own "Added by" labels update without reloading.
- **Sign out:** clears a selected file and its preview. An upload that finishes afterwards does not affect the next account.

## API and backend changes

All additions are nullable or additive; existing fields and ordering are unchanged. No migration, dependency, or environment variable was added.

| Response | Added |
| --- | --- |
| Meal list and detail, recipe detail | `creator`: `id`, `displayName`, `avatar` |
| `GET/PUT /api/v1/profile` | `avatar` |
| `/api/v1/auth/me`, login, password change | `id`, `avatar` |

`MemberReferenceService` uses at most two queries for any number of creators and never contacts Storage. Recipe list items do not include a creator because the library does not show one. An avatar change does not alter the profile version, so it cannot cause a name conflict.

## Frontend changes

- `Avatar.tsx` and `Creator.tsx` are the shared identity components.
- `selfContext.ts` supplies the signed-in member's latest identity to `Creator`.
- `PhotoEditor` and `usePhotoChanges` now also serve the profile. The hook takes a function that returns the photo's API path.

## Verification performed

Run on Linux with JDK 21, Node 22, PostgreSQL 17/Testcontainers, and the pinned photo codecs, on a copy of this branch. The project targets Node 24.

- The new backend test and all five new frontend tests failed before the implementation.
- Backend: all **85 tests passed, zero skipped**, run as two parallel halves; packaging passed.
- **111 focused frontend tests passed**: Avatars, Profile, MealPhotos, RecipePhotos, photoLoader, Journal, App, Accessibility, MealRecipeLinks, and Recipes. One Accessibility test failed in the first run and passed after the correction below.
- Lint, format check, TypeScript, and production build passed.
- Avatar permissions: the avatar endpoints act only on the signed-in account and take no account ID. Tests confirm that an administrator's upload leaves another member's avatar unchanged. The existing 7.2 test covers blocked access to image bytes.

The Accessibility test "announces meal loading and completion" was unreliable since 7.3: it failed in two of three full-file runs on the unchanged 7.4 code. It expected a single status element, but the photo editor adds its own empty one. The test now checks that "Meal saved." is the only announcement.

## Deferred or unverified

- Full frontend suite, browser review, responsive layout, 200% zoom, and real devices: deferred to **7.6**, per AGENTS.md. The new avatar layout has not been looked at in a browser.
- The avatar interface has not been exercised against live Storage. The avatar API was checked live on 2026-12-25 with small JPEG and HEIC files; a phone-sized HEIC was not.
- Another member's new name or avatar appears after the meals or recipe are loaded again.

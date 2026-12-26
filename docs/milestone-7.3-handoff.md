# Milestone 7.3 — Meal photos

Implemented locally on 2026-12-25. Next: **7.4 — Recipe photos**. No commit, push, deployment, or hosted configuration change was performed as part of this slice.

## Delivered

- **Meal detail:** shows the photo, or "No photo yet." The meal's creator and administrators can add, replace, and remove it. Other members only see it.
- **Upload flow:** choosing a file only shows a local preview. Nothing is sent until **Upload photo**; Cancel sends nothing. Photo and text saves are separate. Removal asks for confirmation.
- **HEIC:** files without a browser-supplied type are recognised by extension. When the browser cannot preview the file, its name is shown and it can still be uploaded.
- **Journal:** each meal has a thumbnail or a placeholder icon. Thumbnails load only near the viewport.
- **Navigation:** a selected file, or an upload already running, survives moving between meals, the edit form, and other sections. Selections stay with their own meal. Sign-out discards them and revokes blob URLs. Arrival does not move focus.
- **Failures:** a failed upload keeps the selection and the current photo. If the outcome is unknown (lost response, gateway error), retrying reuses the operation ID, so the server replays instead of duplicating. After a conflict the newer photo is loaded and nothing is overwritten until the member tries again.
- **Feature switch:** photo actions are hidden when `/api/v1/photos/status` reports `enabled: false`.

## API and backend changes

- Meal responses (list, detail, create, update) have a new nullable `photo`, in the existing summary shape. The list reads all photos with one query and never contacts Storage. It is null while photos are disabled.
- Reading image bytes now verifies only the bucket that holds the image, on every request, instead of all three buckets plus that one again. This cuts Storage requests per image from five to two without caching the privacy check. Uploads, readiness, and cleanup still verify all three.
- No migration, dependency, or environment variable was added.

## Frontend structure

| File | Role |
| --- | --- |
| `api/photos.ts` | Photo API; works for any parent path |
| `usePhotoChanges.ts` | Selections, running requests, conflicts, latest photo per parent; reusable for recipes in 7.4 |
| `photoLoader.ts` | At most three image requests at once; retries 503 twice |
| `PhotoImage.tsx` | Authenticated image with blob URL lifetime, lazy thumbnails, and failure state |
| `photoFiles.ts` | Client-side type and size checks |
| `MealPhoto.tsx` | Meal photo controls and journal thumbnail |

## Verification performed

Run on Linux with JDK 21, Node 22, PostgreSQL 17/Testcontainers, and the pinned photo codecs, on a copy of this branch. The project targets Node 24.

- Two new backend tests failed first for the missing `photo` field and the redundant bucket checks. `mvn clean verify` then passed **83 tests, zero skipped**. An earlier full run caught a regression (404 instead of 503 for image reads while photos are disabled), fixed before the final run.
- **65 focused frontend tests passed**: 16 new ones in `MealPhotos.test.tsx` and `photoLoader.test.ts`, plus the existing Journal, MealRecipeLinks, and Accessibility suites.
- Lint, format check, TypeScript, and production build passed.

The frontend tests were written before the components but were first run together with them, so there is no recorded failing run for the frontend.

## Hosted evidence before this slice

On 2026-12-25, with the user's approval, a 400 × 400 JPEG and a 40 × 40 HEIC were uploaded, downloaded, and deleted as an avatar in the live application (commit `d6cb61f`). Both round trips worked, the objects left Storage, and the backend did not restart. Render's free plan does not show memory use.

## Deferred or unverified

- Full frontend suite, browser review, responsive layout, 200% zoom, and real devices: deferred to **7.6**, per AGENTS.md. The new layout has not been looked at in a browser.
- **Phone-sized HEIC on Render is untested.** The free service has 512 MB of memory and 0.15 CPU, while the decoder may use up to 512 MiB and has a 15-second deadline. The user chose to skip this check for now.
- Thumbnails are fetched again on every return to the journal, because image responses are `no-store`. Measure this in 7.6.
- This slice is not deployed, so meal photos have not been exercised against live Storage.

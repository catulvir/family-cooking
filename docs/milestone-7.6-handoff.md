# Milestone 7.6 — Integrated verification and handoff

Completed locally on 2026-12-26, on top of 7.5. Milestone 7 is complete locally; the hosted check below remains. Next: **milestone 8 — Favourites and seasonal home**. No commit, push, deployment, or hosted configuration change was performed as part of this slice.

## Backend layers

Controllers handle HTTP, services make decisions, and repositories and Storage adapters persist. The review found and corrected these leaks, without changing the API:

| Found | Now |
| --- | --- |
| Photo permission rules contained SQL | `PhotoAccess` holds the rules; `PhotoAccessRepository` holds the queries |
| `PhotoService` received Spring's web upload type | The controller converts it to `PhotoUpload` |
| Photo errors carried HTTP status numbers through services and Storage | `PhotoProblem` names the problem; `PhotoExceptionHandler` chooses the status |
| `AccountStatusFilter` read the user repository directly | It uses `UserAccountService` |
| `ProfileRepository` and `PhotoRepository` built API responses | They return records; services build the responses |
| Recipe repositories decided on version conflicts and unknown tags | `RecipeService` and `RecipeTagService` decide |

`PhotoDtos.kt` now contains only API types; internal models and errors have their own files. `LayerTest` checks the boundaries on every backend run. It uses the new test-only dependency ArchUnit 1.4.1, which is not packaged in the app.

One convention stays: recipe repositories still accept `RecipeInput` and return its ingredient and step types. They are plain values shared by the module and contain no HTTP code.

## Problems found in Chrome and fixed

- A photo wider than the card spilled over its edge (since 7.3).
- Tall photos could be taller than the screen. All of the photo is now visible, up to 75% of the screen height.
- On phones, the date squeezed meal names into a very narrow column. It is now below the name.
- The Profile heading touched the navigation line.

## Local verification

Run on Linux with JDK 21, Node 22, and PostgreSQL 17. The project targets Node 24.

- Backend: all **91 tests passed, zero skipped**. They ran as two parallel halves. `HealthControllerTest` failed once because it replaced the repository that the filter used to call; it passed after the test was updated.
- Frontend: the full suite, **170 tests**, passed, along with lint, format check, TypeScript, and production build.

The packaged JAR ran with its own PostgreSQL, synthetic accounts and images, and the official Supabase Storage server image (`supabase/storage-api` 1.112.46). A small local gateway stood in for Supabase's hosted one, exchanging the `sb_secret_` key for a service token. All checks below passed:

- **API, 76 checks:** add, replace, conflicts, and file limits for meal, recipe, and avatar photos, including a 12-megapixel HEIC; ownership; CSRF; signed-out, disabled, and password-change-required accounts; direct Storage access without a key, with a wrong key, and as an anonymous user.
- **Failures and recovery, 24 checks:** Storage outage halfway through an upload, failed deletions, a repeated request after a lost response, the app killed during an upload, a bucket made public, photos switched off, and restarts. Leftover files were removed and current photos kept.
- **Chrome, 90 checks:** 19 with frontend and API on separate addresses, 15 on one address, and 56 layout checks at 360, 768, and 1280 px and at 200% zoom. They covered keyboard removal, drafts, conflicts between two people, outages, a lost connection, failed images, long names, and sign-out. One avatar check first failed because the oversized photo above kept the avatar off screen.
- The backend key did not appear in the frontend files or application logs.

The 200% zoom check used a 640 px viewport at double pixel density, which gives the same layout as zooming a 1280 px window.

### Memory and speed

Measured with a 512 MB memory limit, on this machine rather than on Render:

| | Full CPU | 0.1 CPU (Render free) |
| --- | --- | --- |
| Start | 10 s | about 4.5 min |
| Upload, 12 MP HEIC | 0.7–0.9 s | about 11 s |
| Upload, 24 MP JPEG | 0.5 s | 7–9 s |
| Thumbnail, median | 26 ms | 0.4 s |
| Highest memory use | 475 MB | 464 MB |

The app was never stopped for memory, but HEIC conversion leaves little room under 512 MB. When six large uploads arrived together, one succeeded and five were asked to try again. When 24 thumbnails were requested at once, 14 were refused; the app itself loads three at a time and retries.

## Review follow-up

After the review on 2026-12-26, a lost response to a photo removal can no longer hide a photo that someone added in the meantime. Three new tests failed before the fix. `usePhotoChanges.ts` now covers only selections and requests; `useLatestPhotos.ts` decides which photo to show, and `usePhotosEnabled.ts` checks the feature switch. The full frontend suite, now **173 tests**, passed, along with lint, format check, TypeScript, and production build. The change has not been checked in a browser.

## Full-size phone photos

After deployment, a 24-megapixel iPhone photo (4284 × 5712, about 3 MB) was refused on the phone as larger than 5 MB. iOS probably converted it from HEIC to a larger JPEG; this was not confirmed. The server would have refused it too: it is 24.47 megapixels.

`shrinkPhoto.ts` now makes a JPEG of at most 2048 pixels on the longest side when a photo is chosen. The server keeps at most 1600, so its limits are unchanged. Small photos are sent as they are. A browser that cannot open the file, such as Chrome with HEIC, sends the original, and the server limits still apply.

Two new tests failed before the change. The full frontend suite, now **176 tests**, passed, along with lint, format check, TypeScript, and production build. In desktop Chrome, with a simulated API, an 8.8 MB photo of 4284 × 5712 became 1.2 MB in about 0.6 s. A 48-megapixel photo, a photo with EXIF rotation, and a transparent PNG also came out correctly. Safari and a real iPhone have not been tested.

## Hosted check outstanding

Earlier on 2026-12-25, the avatar API passed against live Render and Supabase with small JPEG and HEIC files. The finished screens, meal and recipe photos, and phone-sized HEIC files have not been checked there. After deploying this branch:

1. Rebuild the backend and frontend. Milestone 7 needs no new settings beyond the [Storage setup runbook](photo-storage-setup.md).
2. Add, replace, and remove one meal photo, one recipe photo, and one avatar. Include a 24-megapixel photo straight from an iPhone.
3. Reload, then check the photos from a second account.
4. Check Render's events for an out-of-memory restart after the HEIC upload.

## Remaining limits

- Sign-ins are kept only in server memory, so everyone is signed out when the backend restarts or sleeps.
- Real phones, screen readers, and Safari or Firefox were not tested.
- Photo files and database metadata must be backed up together; restore drills remain in milestone 11.

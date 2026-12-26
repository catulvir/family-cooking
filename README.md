# Family Cooking Tracker

Private, family-only web application for recording family meals and maintaining reusable recipes with ingredients and instructions. Meals and recipes can have private photos, and members can have a display name and avatar; reviews remain planned.

## Current milestone

Latest review follow-up: linked recipes preserve their originating meal after cancelling or saving a cooking draft, and views no longer autofocus on arrival. [Changes and targeted verification](docs/archive/milestone-6-review-fixes.md).

**Milestone 7 is complete locally**: private photos on meals and recipes, member avatars, and names shown on what each member added. Final verification passed 91 backend tests, 170 frontend tests, and packaged-app checks in Chrome against the real Supabase Storage server software. Checking the finished screens on the hosted app remains after deployment. [7.6 handoff](docs/milestone-7.6-handoff.md).

**Milestone 7.3 is implemented**: meal photos can be added, replaced, and removed on saved meals, with thumbnails in the journal. [7.3 handoff](docs/milestone-7.3-handoff.md).

**Milestone 7.2 is implemented**, including backend HEIC/HEIF-to-JPEG conversion: private Storage adapter, V9 metadata/operation tracking, bounded image processing, protected photo APIs, and durable cleanup recovery. Backend verification passed **81 tests, zero skipped**, plus three Linux codec tests and a packaged Docker conversion smoke check. Photos are disabled by default in the configuration. **Render/Supabase Storage setup can now be prepared** using the [setup runbook](docs/photo-storage-setup.md), before hosted photo acceptance. Docker includes the HEIC runtime; plain-JAR deployments need its additional codec setup. No hosted changes or deployment were performed. [7.2 handoff and limits](docs/milestone-7.2-handoff.md), [milestone 7 plan](docs/milestone-7-plan.md).

**Milestone 7.1 is implemented locally**: Account → Profile, optional display names, read-only email, protected drafts and conflict recovery, and immediate signed-in identity refresh. Its verification passed **50 backend tests (zero skipped), 34 focused frontend tests**, changed-file lint/format checks, and production build. Browser and full frontend verification remain deferred to 7.6. [7.1 handoff](docs/milestone-7.1-handoff.md).

**Milestone 6 is complete locally** as of 2026-11-15: shared recipes, ordered ingredients/instructions, protected editing and drafts, administrator-managed tags, search/filter/sort/pagination, and optional meal-to-recipe links. Final verification passed **44 backend tests (zero skipped), 128 frontend tests**, lint, formatting and production build. Live packaged-app workflows and 36 Chrome captures covered three widths and actual 200% zoom. See the [final handoff and coverage limits](docs/archive/milestone-6-handoff.md) and [completed plan](docs/archive/milestone-6-plan.md).

Milestone 5 established the redesigned private family cooking journal:

- Record a meal with its name, date, optional location, and optional notes.
- Browse the shared family journal, ordered by preparation date and then entry time.
- Edit a meal when you created it; administrators can edit every meal.
- Preserve the existing administrator bootstrap, family accounts, password-change, session, CSRF, and account-status protections.
- Preserve drafts across views, validate forms accessibly, and prevent duplicate submissions.
- Use the Account disclosure for account management and sign out, with screen focus, loading/save feedback, and session-check retry.

Milestone 5 verification passed: 53 frontend tests, lint, formatting, and production build. Its Chrome responsive/keyboard review includes actual 200% zoom. See the [final handoff and coverage limits](docs/archive/milestone-5-handoff.md), [testing summary](docs/archive/reviews/milestone-5.4/README.md), and [completed implementation plan](docs/archive/milestone-5-plan.md).

Milestone **6.1 is implemented**: active members can create and browse reusable recipes with ordered ingredients/instructions, optional servings/notes, and basic pagination. Creators and administrators can edit, with version conflicts preventing silent overwrites. Its verification passed 25 backend tests (zero skipped), 63 frontend tests, lint, formatting, and production build; a headless Chrome smoke review covered three widths. See the [6.1 verification limits](docs/archive/reviews/milestone-6.1/README.md).

Milestone **6.2 is implemented**: ingredient and instruction rows can be added, removed, and reordered with stable field identity and deliberate focus. Nested errors follow their rows; empty lists have actionable validation. Conflict reloads require confirmation for changed drafts and preserve input on failure. Targeted verification passed 34 recipe/schema/form tests and nine selected shared-form regressions, plus changed-file lint/format checks and build. See the [6.2 handoff](docs/archive/milestone-6.2-handoff.md).

Milestone **6.3 is implemented**: administrators create and rename grouped tags; members select them in recipes and see them in the library and detail. Normalized duplicate names are rejected, recipe/tag associations save atomically, and navigation preserves both drafts. Verification passed 32 backend tests (zero skipped), 50 targeted frontend tests, changed-file lint/format checks, and production build. See the [6.3 handoff](docs/archive/milestone-6.3-handoff.md).

Milestone **6.4 is implemented**: recipe discovery includes literal name search, grouped tag filters, sorting, accurate counts, and pagination. Discovery state survives navigation without automatic focus; stale responses cannot replace current results. Its targeted verification passed 36 backend tests (zero skipped), 48 frontend tests, changed-file lint/format checks, and production build. The full frontend and browser checks deferred from this slice were completed in 6.6. See the [6.4 handoff](docs/archive/milestone-6.4-handoff.md).

Milestone **6.5 is implemented**: meals can select, replace or clear a recipe link; Record cooking starts a separate unsaved meal. Existing drafts are protected, and links open current recipe content without rewriting saved meal fields. See the [6.5 handoff](docs/archive/milestone-6.5-handoff.md).

There is deliberately no email delivery, invitation token, password-reset, MFA, direct browser connection to Supabase, dish/recipe deletion, reviews, ratings, or normalized dish ingredients yet. Photo APIs require explicit Storage activation and setup.

## Architecture

The repository is a modular monolith:

| Path | Responsibility |
| --- | --- |
| `backend/` | Kotlin Spring Boot API, migrations, authorization foundation, and tests |
| `frontend/` | React single-page application and frontend tests |
| `docker-compose.yml` | Local PostgreSQL service |
| `.github/workflows/ci.yml` | Backend and frontend verification |

The backend uses Flyway as the schema authority. Hibernate validates the database schema and does not create or modify it. The account foundation uses UUID identifiers, normalized unique email lookup, `ADMIN`/`MEMBER` roles, and `PENDING`/`ACTIVE`/`DISABLED` statuses. The credential migration only adds `password_hash` and `must_change_password` columns; it does not delete or rewrite existing data.

Recipe persistence uses transactional JDBC with a version-checked aggregate update; account and dish persistence uses JPA. A dish records its creator, name, meal date, optional location/notes and a nullable `recipe_id`. Recipe edits do not rewrite meal fields or copy ingredients into meals. Later dish ingredients will refer directly to dishes, and optional reviews will have their own authorization-protected endpoints and will not appear in ordinary dish responses.

## Prerequisites

- JDK 21
- Maven is optional when using the included Maven Wrapper.
- Node.js 24 with npm
- Docker Desktop or another Docker-compatible runtime for PostgreSQL and Testcontainers
- Python 3.12 with the pinned photo codecs for HEIC conversion and backend tests; the backend Docker image includes them. See [codec setup](docs/photo-storage-setup.md#2-configure-the-render-backend).

## Run locally

1. Create the backend and database environment file from the example:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Replace `POSTGRES_PASSWORD` and `DB_PASSWORD` in `.env` with the same local password. To create the initial admin, set `BOOTSTRAP_ADMIN_EMAIL` to your email and `BOOTSTRAP_ADMIN_PASSWORD` to a unique, temporary password.

   To override the Vite development API origin, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_BASE_URL` there. The default is `http://localhost:8080`.

3. Start PostgreSQL:

   ```powershell
   docker compose --env-file .env up -d postgres
   ```

4. Start the backend from a second terminal:

   ```powershell
   Get-Content .env | ForEach-Object {
     if ($_ -match '^(?<name>[^#=]+)=(?<value>.*)$') {
       Set-Item -Path "Env:$($matches.name)" -Value $matches.value
     }
   }
   Set-Location backend
   .\mvnw.cmd spring-boot:run
   ```

   The API health endpoint is `http://localhost:8080/api/v1/health`; Actuator health is `http://localhost:8080/actuator/health`.

5. Install and start the frontend from a third terminal:

   ```powershell
   Set-Location frontend
   npm ci
   npm run dev
   ```

   Vite proxies `/api` requests to `http://localhost:8080` by default. Set `VITE_API_BASE_URL` if the API is running elsewhere.

## Tests and builds

Run the backend verification from `backend/`:

```powershell
.\mvnw.cmd verify
```

The PostgreSQL suites start temporary PostgreSQL 17 containers through Testcontainers. Run with Docker available: domain and migration suites deliberately fail rather than silently skipping database coverage. Install the [photo codecs](docs/photo-storage-setup.md#2-configure-the-render-backend) and set `PHOTO_HEIC_PYTHON` before running backend tests; actual HEIC fixtures are decoded, not skipped when the dependency is missing. CI also checks Linux conversion limits.

Run the frontend checks from `frontend/`:

```powershell
npm ci
npm run format:check
npm run lint
npm test -- --run
npm run build
```

## Database migrations

Add PostgreSQL migrations under `backend/src/main/resources/db/migration` using the form `V<number>__description.sql`. Migrations are immutable once shared. Flyway executes them at application startup, and Hibernate validates their result.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | JDBC PostgreSQL URL; takes precedence over the separate database values |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | PostgreSQL connection parts when `DATABASE_URL` is unset |
| `DB_USERNAME`, `DB_PASSWORD` | PostgreSQL credentials |
| `DB_SSL_MODE` | PostgreSQL SSL mode; use `require` for a hosted provider and `prefer` for the local Docker database |
| `DB_POOL_SIZE` | Maximum backend database connections; keep this small when using a shared managed-database pooler |
| `BOOTSTRAP_ADMIN_EMAIL` | Initial administrator email; no default, and no account is created without it |
| `BOOTSTRAP_ADMIN_PASSWORD` | One-time initial administrator password; leave blank after the account exists |
| `SESSION_COOKIE_SECURE` | Set to `true` in HTTPS production; use `false` only for local HTTP development |
| `SESSION_COOKIE_SAME_SITE` | `lax` for same-site deployment; set `none` with `SESSION_COOKIE_SECURE=true` for separate frontend and API origins |
| `VITE_API_BASE_URL` | Development API origin used by the Vite proxy; configure it in `frontend/.env.local` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call the API; set this to the deployed frontend URL on Render |
| `PHOTO_HEIC_PYTHON` | Absolute Python interpreter path with the pinned photo codecs; supplied by the Docker image, defaults to `python3` for plain-JAR/local runs |
| `PHOTO_STORAGE_ENABLED` | Defaults to `false`; enable the private photo API after Storage configuration |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | HTTPS project origin and backend-only `sb_secret_...` credential; never frontend variables |
| `STORAGE_DISH_PHOTOS_BUCKET`, `STORAGE_RECIPE_PHOTOS_BUCKET`, `STORAGE_AVATARS_BUCKET` | Private bucket names; defaults `dish-photos`, `recipe-photos`, `avatars`; see [required restrictions](docs/photo-storage-setup.md) |

`.env` is ignored by Git. Keep actual passwords and deployment secrets out of the repository.

### Family-account flow

When `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` are set, the application creates the configured bootstrap email as a pending administrator if it does not exist. If the matching legacy account exists but has no password yet, it initializes that account as the pending administrator. An account that already has a password is never changed by bootstrap. The administrator logs in with the bootstrap password and must choose a new password before using the application.

An active administrator can create accounts from the UI. The UI reveals a generated temporary password exactly once; share it directly with the family member. Their account remains pending until they sign in and replace that password. A successful login creates a secure, HTTP-only session cookie lasting 30 days. Sessions are not individually revocable; a disabled account is rejected on its next request.

## Render readiness

The backend supports managed PostgreSQL through `DATABASE_URL` (in JDBC URL form) or the individual `DB_*` variables. It uses forwarded-header support for a reverse proxy and exposes only the unauthenticated health checks. Persisted photos use private object storage when enabled; the application does not depend on the Render filesystem for durable uploads.

For a same-origin Render deployment, use this build command from the repository root:

```sh
npm --prefix frontend ci && npm --prefix frontend run build && cd backend && bash ./mvnw --batch-mode package
```

The backend Maven build includes `frontend/dist` in the packaged Spring Boot JAR when that directory exists, so the resulting service serves the React build and API from one origin. Configure Render to start it with `java -jar backend/target/family-cooking-api-0.0.1-SNAPSHOT.jar`, supply a Render PostgreSQL connection as `DATABASE_URL` in JDBC form, and set `PORT` if Render requires it. This plain-JAR path also needs Python 3.12 and the [photo-codec installation and interpreter setting](docs/photo-storage-setup.md#2-configure-the-render-backend) for HEIC; Maven alone does not install native codecs.

For separate Render services, deploy `frontend/` as a Static Site with `npm ci && npm run build` and publish `dist`. Set its build-time `VITE_API_BASE_URL` to the API's public HTTPS URL. Deploy `backend/` as a Docker Web Service with `backend/` as its root directory; its `Dockerfile` builds and starts the API. Set `CORS_ALLOWED_ORIGINS` to the static site's exact HTTPS origin, `SESSION_COOKIE_SAME_SITE=none`, and `SESSION_COOKIE_SECURE=true`. This permits credentialed cross-origin requests; browser privacy settings that block all third-party cookies remain incompatible with a separate-origin cookie session.

### Supabase PostgreSQL (recommended)

Create the Supabase project in **Central EU (Frankfurt)**. Render is IPv4-only, so in Supabase's **Connect** dialog select the **Shared pooler, session mode** connection string rather than the IPv6-only direct connection. Copy its individual host, port, database, and username values into the Render backend's `DB_HOST`, `DB_PORT`, `DB_NAME`, and `DB_USERNAME` variables, respectively; enter the generated database password as `DB_PASSWORD`. Also set `DB_SSL_MODE=require`, `DB_POOL_SIZE=5`, `SESSION_COOKIE_SECURE=true`, `BOOTSTRAP_ADMIN_EMAIL` to the administrator's email, and a unique `BOOTSTRAP_ADMIN_PASSWORD`. Do not set `DATABASE_URL` in Render when using these individual values. Flyway will apply the additive credential migration and retain all prior data.

Milestone 7.2 implements private Storage support for `dish-photos`, `recipe-photos`, and `avatars`, with generated object keys and metadata in PostgreSQL. Follow the [Storage setup runbook](docs/photo-storage-setup.md) for exact bucket restrictions, backend secrets, activation, and readiness checks. Keep `PHOTO_STORAGE_ENABLED=false` until ready; the existing app works without Storage credentials.

## Next milestones

Milestones 1–3 provide the implemented foundation, private access, and cooking journal. The revised sequence prioritizes the cookbook UI and discovery experience:

4. **UI design agreement** — accepted direction for screen layouts, visual system, navigation, responsive behaviour, and acceptance scenarios. [Design reference and TDD handoff](docs/archive/milestone-4-ui-design.md).
5. **App shell and journal redesign** — complete: consolidated styling, botanical decoration, draft preservation, shared Formik/Yup forms, accessible navigation/focus/feedback, responsive browser review, and final verification. [Handoff](docs/archive/milestone-5-handoff.md).
6. **Recipe library and discovery** — complete locally: reusable recipes, ordered ingredients/instructions, creator/admin editing, protected drafts/conflict recovery, administrator-managed tags, search/filter/sort/pagination and optional meal links. [Final verification and limits](docs/archive/milestone-6-handoff.md).
7. **Photos and personal profiles** — 7.1 display-name profiles, 7.2 private photo backend, 7.3 meal photos, 7.4 recipe photos, 7.5 avatars, and 7.6 integrated verification complete locally; the hosted check remains. [Implementation plan and Render/Supabase setup changes](docs/milestone-7-plan.md).
8. **Favourites and seasonal home** — personal favourites, shared curated collections, and recently cooked dishes.
9. **Ingredient-aware discovery** — normalized dish ingredients and any/all/exclude ingredient search, independently editable from recipes.
10. **Reviews and ratings** — optional feedback with explicit visibility, member ownership, and administrator access; rankings only if compatible with review privacy.
11. **Operational readiness** — deployment verification, backup/restore checks, monitoring, accessibility, performance, and security hardening.

Authorization and privacy are required within every feature milestone. Implementation follows behaviour-first TDD: failing test, minimal implementation, then refactoring. Milestone 4 records acceptance scenarios rather than introducing premature executable tests.

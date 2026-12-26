# Project instructions

## Orientation

- Kotlin/Spring Boot API in `backend/`, React/TypeScript app in `frontend/`, PostgreSQL with Flyway. See `README.md` for architecture, local setup, and configuration.
- Before starting a slice, read the current milestone plan and the latest handoff in `docs/`. Older milestone documents are in `docs/archive/`; open them only when the task needs them.
- Current plan: `docs/milestone-7-plan.md`. Photo storage and API contract: `docs/photo-storage-setup.md`.
- When documents disagree, these instructions take precedence over older plans and handoffs.

## Workflow

- Follow behaviour-first TDD: failing test, minimal implementation, then refactoring.
- Never edit an existing Flyway migration. Add a new `V<number>__description.sql` instead.
- Commit, push, or deploy only when the user explicitly asks.
- Write command output and review artifacts outside the repository, not as log files in the project root.

## Commands (PowerShell)

Run from `backend/`. Tests need JDK 21, a running Docker (Testcontainers), and `PHOTO_HEIC_PYTHON` set to the absolute Python path of the photo-codec environment; see `docs/photo-storage-setup.md`, section 2.

```powershell
.\mvnw.cmd test "-Dtest=DishApiTest"   # targeted
.\mvnw.cmd --batch-mode verify         # full backend verification
```

Run from `frontend/` with Node.js 24.

```powershell
npm test -- --run src/Journal.test.tsx # targeted
npm test -- --run                      # full suite: see Verification timing
npm run lint
npm run format:check
npm run build
```

## Backend code organization

- Generally split backend DTOs, repositories, services, and controllers into separate files within their domain module, following neighboring code (for example, `RecipeTagDtos.kt`, `RecipeTagRepository.kt`, `RecipeTagService.kt`, and `RecipeTagController.kt`).
- Keep related request/response types and small supporting types together when useful; avoid combining the persistence, business logic, and HTTP layers in a single file.
- Controllers and filters handle HTTP and call services. Services make decisions and use no web types. Only repositories contain SQL, and only Storage adapters call Storage. `LayerTest` enforces this.

## Verification timing

- Run browser smoke checks and extensive frontend test suites only during the final step of a milestone, or when the user explicitly requests them earlier.
- During earlier milestone steps, use targeted tests for the behaviour being changed, including the failing-test / implementation / refactoring cycle. Do not run the full frontend suite or broad browser review by default.
- This timing rule does not defer backend verification, migration checks, or focused frontend lint/type/build checks needed for the current change.
- Record verification actually performed and any checks deferred to the final milestone step. Do not describe deferred checks as passed.

This project-wide rule applies to all milestones. For milestone 7, the final verification step is 7.6.

## Navigation focus

- Do not automatically move focus to a heading, field, or return control when opening or returning to a view. Do not simulate this behavior with a focus highlight on arrival.
- Keep visible keyboard focus and deliberate focus handling for actions within the current view, such as validation errors, row editing, and discard confirmations.

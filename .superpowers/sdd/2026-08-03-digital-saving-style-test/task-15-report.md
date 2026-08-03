# Task 15 report: end-to-end, responsive and accessibility verification

## Outcome

- Added deterministic Playwright coverage for the complete Chinese and English public assessment flows in Chromium.
- The Chinese flow answers all 24 questions, resolves all four dynamic follow-ups to `AAAA`, verifies four 49% scales, downloads `digital-saving-style-AAAA-zh-CN.png`, starts again, and confirms both a new session identity and a new constrained question order.
- The English flow switches language after selecting the first answer, proves the answer and current position survive, completes all 24 questions, resolves all four follow-ups to `BBBB`, verifies four 51% scales, downloads `digital-saving-style-BBBB-en-GB.png`, and confirms a fresh restart order.
- Added a direct multi-follow-up browser test that proves ambiguous dimensions appear in Collection, Organization, Retention, Revisiting order.
- Added 360×800 and 1440×1000 Chromium projects. The mobile assertions cover no horizontal overflow, one question fieldset, and navigation actions that remain inside the viewport. The desktop assertion enforces the approved 760px maximum question-column width.
- Added keyboard-only answer selection, arrow-key adjustment and Enter navigation coverage, plus reduced-motion verification on the calculation transition.
- Added axe smoke checks with zero serious or critical violations on the homepage, question page, follow-up page, personalised result page and administrator login page in both desktop and mobile projects.
- Added anonymous access and invalid-login browser checks for the administrator surface.
- Added an explicit live Supabase administrator gate covering authenticated editor axe scanning, invalid and valid image uploads, draft editing, preview, complete-version publication and confirmation on the public result page.
- Added an explicit live anonymous-submission gate proving the request is absent and the submit button disabled until separate consent is checked, then verifying exactly one successful POST.
- Normal browser runs force anonymous submission off. Neither live gate is silently mocked or reported as passed.
- Added a test-only Node runner that starts Next development mode, waits for HTTP readiness, runs Playwright, and stops only its own server process. This avoids a reproducible Windows Playwright `webServer` teardown hang while leaving `playwright.config.ts` usable with an externally managed `PLAYWRIGHT_BASE_URL`.
- Playwright reports and failure artefacts are ignored by Git.

## TDD red/green evidence

### Responsive width defect

1. RED command:

   `npx playwright test tests/e2e/responsive-a11y.spec.ts --grep constrained --project=chromium-desktop --trace=off --timeout=30000`

2. RED result: 1 failed. The browser measured the assessment `<main>` at 768px at a 1440px viewport; the approved maximum and test expectation were 760px.
3. Root cause: Tailwind `max-w-3xl` resolves to 48rem/768px.
4. Minimal production change: replace that single class with `max-w-[760px]` on the assessment question container.
5. Focused GREEN result: 1/1 passed in 1.6s.

### Neighbour-card contrast defect

1. RED command: full desktop E2E run with the new axe route coverage.
2. RED result: axe reported a serious `color-contrast` violation for both muted neighbour-card text elements: `#615f58` on `#a8bcc4` produced 3.24:1, below the required 4.5:1.
3. Root cause: the shared muted text token is valid on paper/surface backgrounds but not on the darker mist-blue neighbour card.
4. Minimal production change: use the existing `--ink` token for only the neighbour eyebrow and tagline. The background, layout and low-saturation palette remain unchanged.
5. Focused GREEN result: public/login axe test 1/1 passed in 5.8s.

### Test-scoped corrections

- Initial broad `Next` and `alert` locators also matched the Next development toolbar and route announcer. They were tightened to exact user controls; no production change was made.
- Follow-up A/B markers are intentionally `aria-hidden`, so the browser tests select the first/second real scenario button rather than assert on hidden decoration.
- The deterministic random fixture now persists its PRNG state in tab-scoped `sessionStorage`, so a full document navigation cannot reset the restart order.
- One combined run encountered `/follow-up` compilation errors while orphaned development servers from an earlier teardown experiment were concurrently writing `.next/dev`. Recorded test processes were removed, the managed runner was added, and clean repeated runs completed without the infrastructure flake.

## Verification evidence

- Playwright discovery: 15 tests across 5 spec files and 2 Chromium projects.
- Full runnable browser suite: `npm run test:e2e -- --timeout=60000` — exit 0; 13 passed, 2 explicitly skipped live deployment gates, 0 failed, 32.0s browser time / 44.8s command time.
- Unit and component suite: `npm test` — exit 0; 27 files, 280/280 tests passed.
- TypeScript: `npx tsc --noEmit` — exit 0.
- Lint: `npm run lint` — exit 0; zero reported warnings or errors.
- Production build: `npm run build` — exit 0; Next.js 16.2.12 compiled, type-checked and generated all 15 routes successfully.
- Staged whitespace validation: `git diff --cached --check` — exit 0.
- Browser-test secret scan: no embedded service-role token or administrator storage-state value found.
- Chromium 151.0.7922.34, headless shell and FFmpeg were installed successfully through Playwright 1.62.1 in the standard user browser cache.

## Live deployment gates

The environment has no Supabase CLI, Docker, live Supabase credentials, approved administrator account or authenticated browser storage state. The following tests exist but were skipped rather than fabricated:

1. Administrator edit/upload/publish gate
   - Apply all migrations and seed a complete 16-profile draft in an isolated test Supabase project.
   - Create/approve an administrator and capture an authenticated Playwright storage-state file outside the repository.
   - Provide server-side Supabase configuration to the Next test server.
   - Run with `LIVE_SUPABASE_ADMIN_E2E=1` and `PLAYWRIGHT_ADMIN_STORAGE_STATE=<absolute path>`; optionally set `PLAYWRIGHT_ADMIN_PROFILE_CODE`.
   - Confirm the test project may be mutated: it publishes a complete draft version and uploads assets.

2. Explicit-consent anonymous submission gate
   - Use an isolated Supabase test project with current migrations and seed.
   - Publish settings with anonymous collection enabled and configure the server-only route credentials.
   - Run with `LIVE_SUPABASE_ANONYMOUS_E2E=1`.
   - The gate verifies no request before consent and exactly one successful consented submission.

Service-role credentials are consumed only by existing server-only application code. No secret or authenticated storage state is passed to or committed in browser source.

These gates must run, together with the existing 34-assertion pgTAP suite, before a production deployment can claim live administrator/upload/publication or anonymous-submission integration is verified.

## Changed files in implementation commit

- `.gitignore`
- `package.json`
- `playwright.config.ts`
- `scripts/run-playwright-e2e.mjs`
- `tests/e2e/helpers.ts`
- `tests/e2e/assessment-zh.spec.ts`
- `tests/e2e/assessment-en.spec.ts`
- `tests/e2e/follow-up.spec.ts`
- `tests/e2e/admin.spec.ts`
- `tests/e2e/responsive-a11y.spec.ts`
- `src/features/assessment/assessment-provider.tsx`
- `src/features/results/neighbour-card.tsx`

## Review fix round 1/5

### Deterministic local Supabase gate

- Added `supabase/config.toml`, using the checked-in migrations and `supabase/seed.sql` on every local reset.
- Added a fail-closed fixture CLI. It accepts only `http://127.0.0.1:54321` and requires the exact `RESET_LOCAL_SUPABASE_E2E` confirmation before any reset or database mutation. Remote, linked, alternate-port and `localhost` targets are rejected.
- Setup runs `supabase db reset --local`, creates deterministic confirmed admin and non-admin Auth users through the local service-role API, inserts only the admin into `admin_profiles` through the exact local project database container, enables anonymous collection in the local published setting, creates the complete 16-profile v1 draft through the real administrator RPC, and verifies both the draft count and published settings.
- The fixture signs both users in through Supabase SSR and writes ignored, short-lived Playwright storage states to `.auth/`. It does not require or accept production credentials. The local service-role key remains process-local; generated auth states are deleted on teardown.
- The live orchestrator runs `supabase test db --local` before Playwright, so all 34 pgTAP assertions gate the browser mutation flow. It then runs the administrator publication, authenticated non-admin denial and consented anonymous-submission cases, and finally resets the local database and removes generated states even when a browser assertion fails.
- A partial fixture setup also removes generated states and attempts a second local reset before returning the original failure. The same approved environment is passed to every reset, status, database-container and pgTAP subprocess.

### Browser boundary and assertion strengthening

- Added a browser test for an authenticated user absent from `admin_profiles`. It remains on the protected route, sees only the generic `Access denied.` response, and never receives the profile grid or draft controls.
- Set the administrator publication, non-admin authorization and anonymous-submission groups to zero retries, overriding the CI retry default for all stateful live cases.
- The 360px action assertion now hit-tests the centre of the actual Next button, clicks it, and verifies progress advances to question 2.
- Both locale flows now wait for download completion, read the downloaded bytes, verify the eight-byte PNG signature, and inspect exact 1080x1350 PNG metadata.
- Replaced the machine-specific short Windows npm path in Playwright configuration with the portable `npm.cmd` command name.

### TDD evidence

1. RED: `node node_modules/vitest/vitest.mjs run tests/unit/live-supabase-e2e-fixture.test.ts` exited 1 with 4/4 failures because the guarded fixture CLI, local config and exact live commands did not exist.
2. GREEN: after the minimum fixture implementation, the focused contract suite passed 4/4.
3. A second RED added the pgTAP orchestration contract and failed 2/4 because the plan and command were absent.
4. GREEN: the focused contract suite passed after the live runner and package command were wired to `supabase test db --local`; it now has five passing cases including subprocess-environment propagation.

### Exact live command

With the Supabase CLI and Docker installed:

```powershell
supabase start
$env:E2E_MUTABLE_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:E2E_MUTATION_CONFIRM = 'RESET_LOCAL_SUPABASE_E2E'
npm run test:e2e:live
supabase stop
```

`npm run test:e2e:live` performs setup reset, fixture creation and verification, the 34-assertion pgTAP suite, all live browser gates, teardown reset, and generated-state removal. For inspection, `node scripts/e2e/supabase-fixture.mjs plan` prints the ordered mutation plan without contacting Supabase.

### Fix-round verification

- Fixture safety contract: 5/5 passed.
- Playwright discovery: 16 tests across five files and two Chromium projects.
- Runnable browser suite: 13 passed, 3 explicitly skipped live Supabase gates, 0 failed. The PNG signature/dimension and mobile hit-target/click assertions passed.
- Unit and component suite: 28 files, 285/285 tests passed.
- TypeScript: passed with no emitted files.
- ESLint: passed with no reported warnings or errors.
- Production build: Next.js 16.2.12 compiled, type-checked and generated all 15 routes.
- Fixture fail-closed check: without confirmation it exited before invoking the CLI with `Refusing to reset Supabase`.
- Live environment probe: the approved local plan printed successfully, then setup stopped at `spawn supabase ENOENT`; both Supabase CLI and Docker are absent, so no live gate is claimed as passed.

## Review fix round 2/5

### Schema-aligned fixture provisioning

- Corrected the local fixture insert to match the real `admin_profiles(user_id, active)` schema. Administrator email remains in the local Auth user and JWT, where the application audit path reads it; it is not duplicated into a nonexistent profile column.
- Added a static migration/fixture SQL contract that parses the declared `admin_profiles` columns and fails when fixture insert columns drift from the checked-in schema.

### Destructive browser-target isolation

- Added a shared local-browser target guard used before fixture setup. The destructive runner rejects any ambient `PLAYWRIGHT_BASE_URL` or `PLAYWRIGHT_PORT`, including apparently local values, before it can invoke database reset.
- After the clean preflight, the runner constructs a new child environment with the only approved values: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3100`, `PLAYWRIGHT_PORT=3100`, and managed-local-server mode enabled.
- The Playwright runner now honours that managed-local-server flag, starts its own Next server bound to `127.0.0.1:3100`, waits for that exact origin, and passes the same exact base URL to the browser process. An ambient external or divergent-port target cannot reach the mutation fixture.

### Failure-safe generated-state cleanup

- Teardown now attempts generated `.auth` deletion whether local database reset succeeds or fails. A reset error is rethrown after deletion, and combined reset/deletion failures are reported together instead of one masking the other.
- Setup failure cleanup likewise attempts both the compensating reset (when initial reset completed) and generated-state deletion, preserving the original setup failure together with any cleanup failures.

### TDD evidence

1. RED: the expanded focused suite ran 13 cases with 7 intended failures: teardown left `.auth`, fixture SQL emitted `email`, four ambient target cases reached reset, and the approved local target resolver did not exist.
2. GREEN: after the minimal schema, target-guard and cleanup changes, the same focused suite passed 13/13.
3. Mutation coverage: adding an unknown fixture insert column fails the schema contract; removing either target guard lets a hostile environment reach the fake reset; moving auth deletion after a throwing reset leaves the seeded `.auth` directory and fails the cleanup case.

### Fix-round verification

- Fixture/target contracts: 13/13 passed.
- Playwright discovery: 16 tests across five files and two Chromium projects.
- Default browser suite: 13 passed, 3 explicitly skipped live Supabase gates, 0 failed.
- Unit and component suite: 28 files, 293/293 tests passed.
- TypeScript: passed with no emitted files.
- ESLint: passed with no reported warnings or errors.
- Production build: Next.js 16.2.12 compiled, type-checked and generated all 15 routes.
- Live gate: Supabase CLI and Docker remain unavailable, so local reset, pgTAP and live mutation tests are still not claimed as passed.

## Commit

Implementation commit: `32f9be1` — `test: verify complete responsive assessment experience`

Review fix commit: `6e3693a` — `test: harden live Supabase browser gates`

Review fix round 2 commit: `ae7e75c` — `test: isolate destructive browser fixtures`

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

## Commit

Implementation commit: `32f9be1` — `test: verify complete responsive assessment experience`

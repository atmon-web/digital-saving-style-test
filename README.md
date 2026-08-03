# Digital Saving Style Test / 数字保存模式测试

A responsive, bilingual (`zh-CN` and `en-GB`) assessment for exploring how
people collect, organise, retain, and revisit digital material. The public
assessment is local-first: it needs no account, keeps progress in the browser,
and falls back to versioned seed content whenever Supabase is absent or cannot
provide one complete compatible publication.

The product describes habits. It is not a medical or psychological diagnosis,
and no result is presented as the correct or healthiest type.

## Product surfaces and routes

| Route | Purpose |
| --- | --- |
| `/` | Bilingual introduction, privacy/disclaimer copy, and test start |
| `/about` | Method, research boundary, privacy, and non-diagnostic context |
| `/test` | One-question responsive assessment with keyboard support and local resume |
| `/follow-up` | Only the dimensions in the configured middle interval, in canonical order |
| `/calculating` | Short, skippable result transition |
| `/result/[resultCode]` | Personalised result when a compatible local snapshot exists; generic profile otherwise |
| `/admin` | Identity-aware entry point: approved administrators reach the dashboard; everyone else returns to sign-in |
| `/admin/login` | Passwordless administrator magic-link request; no public registration |
| `/admin/dashboard` | Content completeness, draft, image, translation, and version status |
| `/admin/profiles` | The 16 profile sets and their draft/published states |
| `/admin/profiles/[code]` | Bilingual profile copy, arrays, alt text, and image replacement |
| `/admin/profiles/[code]/preview` | Administrator-only draft preview with clearly labelled sample scales |
| `/admin/questions` | The 24 core questions and four follow-up scenarios |
| `/admin/settings` | Homepage, disclaimer, thresholds, versions, language, maintenance, and collection settings |

Only the 16 codes from `AAAA` through `BBBB` are valid result routes. An invalid
code returns the friendly not-found state. A direct valid link never invents
personal scores when no compatible browser result exists.

## Prerequisites

- Node.js 22.13 or newer and npm (release verification uses Node 24.18.1).
- Git.
- Chromium for the browser suite (`npx playwright install chromium` if it is
  not already installed).
- For Supabase work: the Supabase CLI and a running Docker-compatible runtime.
  The local stack needs roughly 7 GB of available memory.
- For a hosted release: owner-controlled Supabase and Vercel projects, a final
  HTTPS origin, and an owner-supplied administrator email.

Install exactly the dependency graph in `package-lock.json`:

```powershell
npm ci
```

On Windows systems that block PowerShell's `npm.ps1`, use `npm.cmd` in the same
commands.

## Local seed mode (no Supabase)

The complete public journey works without environment values:

```powershell
Copy-Item .env.example .env.local
npm run dev
```

Leave every Supabase value blank, then open `http://localhost:3000`. The public
repository uses `src/content/seed/` atomically: 24 questions, four follow-ups,
16 profiles, and one coherent version triple. Scores, question order, answers,
locale, and the result snapshot remain in browser storage. No answers are sent
to a server in this mode.

Seed mode deliberately does not emulate administrator authentication, database
writes, Storage uploads, publication, or anonymous result submission. The login
page reports that administration is unavailable until Supabase and the site
origin are configured.

## Local Supabase setup, migrations, seed, and pgTAP

The checked-in `supabase/config.toml` uses the local API at
`http://127.0.0.1:54321`. From the repository root:

```powershell
supabase start
supabase db reset --local
supabase test db --local
supabase status -o env
```

`db reset --local` destroys only the local project database, replays the four
migrations in timestamp order, and then runs `supabase/seed.sql`. The seed is
generated from the typed source content and publishes v1 with anonymous
collection off. `supabase/tests/rls.test.sql` has exactly **36 pgTAP assertions**
covering public reads, non-admin denial, administrator RPCs, Storage policies,
anonymous-result isolation, version validation, and atomic publication.

Map the local status output into an ignored `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY from supabase status>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY from supabase status>
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000
ANONYMOUS_RESULTS_ENABLED=false
```

Never commit that file or paste the service-role key into browser code, test
fixtures, screenshots, or issue reports. Stop the local stack with
`supabase stop` when finished.

## Create the first administrator and use magic-link login

There is no sign-up route, and `signInWithOtp` is called with
`shouldCreateUser: false`. An administrator therefore needs both a Supabase Auth
user and an active `admin_profiles` row.

1. Create the owner-approved user in Supabase Dashboard → Authentication →
   Users or through a trusted server-side Supabase Auth admin API. For local
   development, the same can be done in local Studio (the URL is printed by
   `supabase status`). Do not use a public browser signup flow, and do not invent
   or commit an email address.
2. Allowlist that existing Auth user with the SQL editor:

   ```sql
   insert into public.admin_profiles (user_id, active)
   select id, true
   from auth.users
   where email = '<owner-supplied-admin-email>'
   on conflict (user_id) do update set active = excluded.active;
   ```

   Confirm that exactly one row was affected. A user who exists in Auth but has
   no active row receives only a generic access-denied response.
3. Set `NEXT_PUBLIC_SITE_URL` to the exact bare origin. Production accepts HTTPS
   only; local development accepts loopback HTTP. Do not include a path,
   credentials, query, or fragment.
4. In Supabase Auth URL Configuration, set the production Site URL and allow the
   exact callback `https://your-domain.example/admin/auth/callback`. Add the
   corresponding preview callback only when preview administration is intended.
   The local config already allows the 3000 development callback and isolated
   3100 E2E callback.
5. Visit `/admin/login`, request a link for the approved address, and open the
   captured local email or delivered production email. The callback exchanges
   the code, rechecks `admin_profiles`, and then redirects only to a safe admin
   path. Unknown and unapproved addresses receive the same request response to
   prevent account enumeration.

If a customised Supabase magic-link email template is used, ensure it honours
the supplied redirect URL rather than hard-coding a different site path.

## Content editing, draft preview, and publication

All administrator reads and writes are session-protected on the server and
constrained again by RLS/RPC validation.

### Profiles and images

Open `/admin/profiles`, select a version and code, edit the Chinese and English
tabs, then **Save draft**. Strengths and challenges remain arrays. An upload must
be PNG, JPEG, or WebP, at most 10 MB, 256–8,000 px per side, and no more than 40
million pixels. The server verifies real bytes/dimensions, stores a timestamped
original, and generates a separate WebP up to 1,600 × 1,600.

Use **Preview draft** before publication. **Publish version** promotes the
complete set of all 16 profiles atomically; it never publishes one profile in
isolation. Uploading or publishing does not overwrite or delete the currently
published original.

### Questions and follow-ups

`/admin/questions` edits bilingual copy, display order, and enabled state while
preserving the fixed scoring identity: exactly `q1`–`q24`, the approved
dimension and scoring direction for every key, one display-order position from
1–24 per question, and one follow-up row per dimension. A draft may be saved
while questions or follow-ups are disabled; the editor labels whether it is
ready to publish. Publication independently requires six active questions per
dimension and one active follow-up per dimension. Save to a new question
version when question content changes. Internal scoring fields are never shown
on the public question page.

### Settings and complete versions

`/admin/settings` edits bilingual homepage/disclaimer/card text, thresholds,
dynamic follow-ups, anonymous collection, maintenance mode, default locale, and
the test/question/scoring version references. Thresholds stay within 1–5 with
the A threshold below B. A scoring or dynamic-follow-up change requires the
explicit comparability acknowledgement and a new scoring version; a question or
scoring change also requires a new test version.

**Save settings draft** leaves the public release untouched. **Publish complete
version** validates the compatible 24-question, four-follow-up, 16-profile, and
settings sets and archives/promotes them in one PostgreSQL transaction. If any
remote published bundle is incomplete or version-incoherent, public pages use
the complete local seed instead of mixing rows.

## Owner-confirmed image mapping and non-destructive rule

This owner-confirmed mapping was not inferred from the artwork.
Codes remain stable even if display names are edited later.

| Original | Code | 中文名 | English name |
| --- | --- | --- | --- |
| `1.png` | `AAAA` | 数字仓鼠 | Digital Hamster |
| `2.png` | `AAAB` | 宝藏潜水员 | Treasure Diver |
| `3.png` | `AABA` | 临时捕手 | Catch-and-Release Collector |
| `4.png` | `AABB` | 灵感冲浪手 | Inspiration Surfer |
| `5.png` | `ABAA` | 深库档案员 | Deep Archivist |
| `6.png` | `ABAB` | 云端图书馆长 | Cloud Librarian |
| `7.png` | `ABBA` | 秩序园丁 | Order Gardener |
| `8.png` | `ABBB` | 信息指挥家 | Information Conductor |
| `9.png` | `BAAA` | 抽屉珍藏家 | Drawer Keeper |
| `10.png` | `BAAB` | 口袋寻宝家 | Pocket Treasure Hunter |
| `11.png` | `BABA` | 轻装收藏家 | Light Collector |
| `12.png` | `BABB` | 灵感侦察员 | Idea Scout |
| `13.png` | `BBAA` | 私人博物馆长 | Private Museum Keeper |
| `14.png` | `BBAB` | 知识花园主 | Knowledge Gardener |
| `15.png` | `BBBA` | 极简档案师 | Minimal Archivist |
| `16.png` | `BBBB` | 数字策展人 | Digital Curator |

The canonical PNGs live in `public/images/profiles/original/`; they are never
overwritten. `npm run images:optimize` reads those 16 files and writes only
`public/images/profiles/optimized/1.webp` through `16.webp`. Re-running it is
deterministic and may replace WebP derivatives, never originals. Administrator
replacements use new `original/<code>/<timestamp-id>.<ext>` and
`optimized/<code>/<timestamp-id>.webp` Storage objects, retaining prior
published originals.

Hosted Storage images are served through the same-origin
`/profile-images/[...path]` route after checking that the path belongs to a
published profile. Consequently no remote Next Image host allowlist or
`vercel.json` is required.

## Environment variables

`.env.example` contains names with blank values only. Copy it to ignored
`.env.local` for development; configure real values in the Vercel project for
Preview/Production.

| Variable | Exposure | Required behavior |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + server | Supabase project API URL. Blank means coherent local seed fallback and no admin. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + server | Public anonymous/publishable key constrained by RLS. It is not the service-role key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Privileged key used only by the validated anonymous submission route. Never prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SITE_URL` | Browser + server | Exact canonical bare origin; HTTPS is mandatory in production. Required for magic-link redirects and secure auth cookies. |
| `ANONYMOUS_RESULTS_ENABLED` | Server only | Only the exact string `true` enables the API gate. Blank, missing, `false`, or any other value disables it. |

Test-only fixture variables (`E2E_MUTABLE_SUPABASE_URL`,
`E2E_MUTATION_CONFIRM`, `LIVE_SUPABASE_*`, and generated Playwright state paths)
are set by the documented local gate. They are not Vercel application settings.

## Privacy and completely disabling anonymous collection

Anonymous collection has two independent operator off controls plus the user's
separate consent:

1. Keep `allow_anonymous_results = false` in the **published** settings version
   (the v1 seed default). In the admin UI, save and publish a settings version
   with **Enable anonymous collection** unchecked.
2. Keep `ANONYMOUS_RESULTS_ENABLED=false` (or blank/missing) in the server
   environment. Only exact `true` opens this gate, and a Vercel value change
   applies on the next deployment.
3. Even when both operator gates are enabled, the result page starts unchecked
   and sends nothing until the user reads the separate notice, checks consent,
   and submits.

Either operator control being off blocks persistence. For an immediate shutdown,
set the Vercel variable to `false` and redeploy; also publish the database
setting as false for defence in depth. The route accepts only the strict
anonymous schema, recomputes the result from the current published instrument,
uses a server-only RPC, and stores no name, email, exact IP, location, or device
fingerprint. Failed submission never blocks the result page.

## Verification commands

Run the local release gate from a clean checkout:

```powershell
npm ci
npm run images:optimize
npm test
npx tsc --noEmit
npm run lint
npm run test:e2e
npm run build
```

The default E2E suite starts its own app at `127.0.0.1:3100`, forces anonymous
collection off, covers desktop and 360 px mobile Chromium, bilingual complete
flows, keyboard use, PNG download dimensions, responsiveness, and axe smoke
checks. It intentionally skips the three Supabase mutation groups.

Run the destructive live integration gate only against the checked-in local
project. It rejects any other target, rejects ambient `PLAYWRIGHT_BASE_URL` or
`PLAYWRIGHT_PORT`, resets the local database before and after, generates
short-lived ignored admin/non-admin states, executes all 36 pgTAP assertions,
and then tests admin publication, non-admin denial, upload, and consented
submission:

```powershell
supabase start
Remove-Item Env:PLAYWRIGHT_BASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:PLAYWRIGHT_PORT -ErrorAction SilentlyContinue
$env:E2E_MUTABLE_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:E2E_MUTATION_CONFIRM = 'RESET_LOCAL_SUPABASE_E2E'
npm run test:e2e:live
Remove-Item Env:E2E_MUTABLE_SUPABASE_URL
Remove-Item Env:E2E_MUTATION_CONFIRM
supabase stop
```

Never point that fixture at a hosted, linked, staging, or production project.

### Dependency audit status

Earlier online npm install/audit output in this project reported **three
high-severity dependency-tree findings**. The retained task evidence did not
capture their package or advisory identifiers, so they are unresolved rather
than silently reclassified. At the Task 16 release pass,
`npm audit --offline --json` reported 0 entries across 573 dependencies (36
production, 504 development, and the remaining optional/peer categories), but
that offline cache result is not authoritative and does not supersede the
earlier online finding. A fresh online advisory query was blocked in the
restricted build environment; `npm audit` against the live registry, followed
by review of all three prior high-severity findings, remains a production gate.
No `npm audit fix --force` or other unsafe forced upgrade was run or is
recommended; upgrade deliberately and rerun the full release gate.

## Supabase and Vercel deployment

No deployment is performed by this repository task. The following is the
reproducible operator procedure once credentials, projects, final domain, and
publication approval exist.

### 1. Prepare hosted Supabase

```powershell
supabase login
supabase link --project-ref <owner-approved-project-ref>
supabase migration list
supabase db push --dry-run
supabase db push
```

Use migrations for schema changes; never reset a production project. For a
brand-new staging project, `supabase db push --include-seed` applies the checked-
in v1 seed. For production, first review `supabase/seed.sql` (it contains only
baseline public content, but is intentionally not idempotent), verify the target
is empty, and apply it exactly once through an audited database-data deployment
or the Supabase SQL editor. Do not rerun it on an existing content database.

Then create/allowlist the first administrator as above. Configure Supabase Auth
Site URL to the final HTTPS origin and add the exact
`/admin/auth/callback` redirect. Keep anonymous collection off until the owner
has separately approved the research notice and retention process.

In the hosted project's Authentication settings, explicitly disable new-user
signup before release. This blocks public client registration while preserving
owner-controlled user creation through the Dashboard or trusted service-role
Auth admin API. The application's magic-link request also keeps
`shouldCreateUser: false`, so requesting a link cannot create an account.

### 2. Configure and deploy Vercel

Import this repository as a Next.js project (or run `vercel` for Preview and
`vercel --prod` only after approval). Use `npm ci` as install behavior and
`npm run build` as the build command. No custom `vercel.json` is needed.

Set all five application variables for the intended Vercel environment. Start
with `ANONYMOUS_RESULTS_ENABLED=false`; use the hosted Supabase URL and public
anon key; store the service-role key as a server-only secret; set
`NEXT_PUBLIC_SITE_URL` to the final HTTPS bare origin. Redeploy after changing
environment values. Preview magic links require an explicitly allowlisted,
stable preview origin; do not broadly allow arbitrary redirects for production.

### 3. Production smoke checklist — mandatory gate

Run these checks on the actual deployment before calling the release live:

- [ ] `/` loads with the published or intentional seed content, and switching
  中文 / English updates `<html lang>` between `zh-CN` and `en-GB`.
- [ ] `/test` starts one responsive question without requesting personal data;
  refresh and language switch retain its answer/order.
- [ ] One complete assessment reaches the expected code, four scales, neighbour,
  current illustration, and a valid 1080 × 1350 PNG card.
- [ ] `/result/AAAA` loads as a valid generic result in a clean browser, while
  `/result/ZZZZ` returns the friendly 404 state.
- [ ] Original and optimized local images load; a published hosted Storage image
  loads through `/profile-images/...` without exposing the service-role key.
- [ ] Anonymous and authenticated non-admin visits to protected admin routes are
  redirected/denied; the owner-approved magic link reaches the dashboard.
- [ ] In staging, save a draft, preview it, upload a valid image, reject a text
  file, publish the complete version, and confirm the public page changes.
- [ ] With both collection controls off, the consent UI is hidden and the API
  returns 403. If collection is intentionally approved, verify no request before
  consent and exactly one accepted request after consent.
- [ ] Check Vercel function/build logs for secret leakage, runtime errors, and
  unexpected third-party requests.

Actual production deployment and this smoke checklist are unresolved release
gates until an owner authorises publication and supplies credentials.

## Session compatibility note for this release

The revised `content-v1-…` fingerprint now hashes only result-defining inputs:
the version triple, thresholds, dynamic follow-up behavior, canonical
questions/follow-ups, and profile result content. Operational changes such as
maintenance mode, anonymous collection, homepage/disclaimer copy, default
locale, and card branding no longer invalidate a compatible session.

This algorithm revision has a **one-time compatibility impact**: a session or
personalised result created by an earlier build with the previous fingerprint
may not match this build even when the visible version remains `v1`. On the next
assessment visit, that in-progress session is archived in browser storage and a
new session is created (unless maintenance mode intentionally prevents starting
one). An old result link still shows the generic profile, but its personal
scales are withheld. Announce this once at deployment and avoid publishing the
change while users are expected to have critical in-progress sessions.

## en-GB human-review warning

All en-GB questions, follow-up prompts/options, homepage and disclaimer copy,
16 profile names/taglines/descriptions/strengths/challenges/advice/alt text,
share-card wording, consent notice, and administrator-facing explanatory copy
are editable drafts. They have not been professionally translated, clinically
validated, or culturally reviewed. A human reviewer familiar with British
English and the Chinese source must approve them before public research use.

## Source discrepancies, owner decisions, and known limits

Resolved source discrepancies:

- The source summary and later detailed definitions disagreed on two names. The
  owner-approved detailed names are `AABA` 临时捕手 / Catch-and-Release Collector
  (not 快闪收藏家) and `BABB` 灵感侦察员 / Idea Scout (not 灵感游击手).
- The owner confirmed the numbered `1.png`–`16.png` mapping above. The code order
  and scoring relationship were never inferred from image appearance.

Remaining owner/release gates:

- Professional en-GB review and final editorial approval.
- A small pilot of the 24-item instrument and recorded version before research
  claims; the application is not a validated diagnostic tool.
- Final Supabase project, administrator identity, SMTP/email delivery, Vercel
  project/domain, and result-card site name.
- An explicit decision to keep anonymous research collection off or to approve
  its notice, purpose, retention, and operational controls.
- Clean hosted migration/seed verification, the 36-assertion pgTAP suite, the
  destructive local live E2E gate, a production build in the deployment
  environment, and the production smoke checklist.

Known product limits:

- Browser-local progress is device/browser specific and can be lost when site
  storage is cleared; memory fallback cannot survive refresh.
- Multi-tab conflicts require a user choice and do not silently merge answers.
- Valid result URLs without a matching local snapshot show generic content only.
- Web Share depends on browser support; PNG download is the fallback.
- Local seed mode has no admin/write/upload capability and does not mirror
  hosted email delivery.
- No advertising or third-party behavior analytics are installed. Operational
  hosting logs remain subject to the owner's Vercel/Supabase configuration and
  privacy notice.

## Repository hygiene

`.gitignore` excludes real `.env*`, `.vercel/`, generated `.auth/` storage
states, test artefacts, build output, and debug logs. `.env.example` is the sole
explicit exception and contains blank assignments only. Before every release, inspect
`git status`, confirm no real `.env` file is tracked, and scan committed files
for credentials, personal test data, and hard-coded administrator emails.

Reference operations documentation:
[Supabase local development](https://supabase.com/docs/guides/local-development/cli-workflows),
[Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations),
[Supabase Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls),
[Vercel environments](https://vercel.com/docs/deployments/environments), and
[Vercel CLI deployment](https://vercel.com/docs/cli/deploy).

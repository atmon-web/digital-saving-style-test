# Remove Result Bilingual Subtitle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the alternate-language profile name beneath the primary result heading for all 16 saving profiles while keeping every other result-page surface unchanged.

**Architecture:** The public result hero is shared by all profile codes and both locales. Change only `ProfileHero` so it resolves and renders the active-language name, then lock the behaviour with Chinese and English component assertions.

**Tech Stack:** Next.js 15, React 19, TypeScript, Vitest, Testing Library, Tailwind CSS

## Global Constraints

- Apply the change to all 16 saving profiles in both supported languages.
- Preserve bilingual profile data, admin editing, the share card, and the neighbouring-profile card.
- Preserve the profile code, tagline, description, illustration, dimension results, recommendations, and all remaining result-page content.
- Do not leave an empty subtitle element or fixed-height placeholder.

---

### Task 1: Remove the alternate-language result subtitle

**Files:**
- Modify: `tests/components/result-page.test.tsx`
- Modify: `src/features/results/profile-hero.tsx`

**Interfaces:**
- Consumes: `ProfileHero({ profile, locale }: ProfileHeroProps)` and the existing `SavingProfile.name` bilingual data.
- Produces: The same `ProfileHero` component API, rendering only `resolveText(profile.name, locale)` as the heading.

- [x] **Step 1: Write the failing Chinese and English assertions**

In the Chinese personalised-result test, replace the assertion that expects the English alternate name with:

```tsx
expect(screen.queryByText('Cloud Librarian')).not.toBeInTheDocument();
```

In the language-switching test, replace the assertion that expects the Chinese alternate name after switching to English with:

```tsx
expect(screen.queryByText('云端图书馆长')).not.toBeInTheDocument();
```

Keep the existing heading assertions in both tests so the active-language name remains covered.

- [x] **Step 2: Run the focused tests and verify RED**

Run:

```powershell
& .\node_modules\.bin\vitest.cmd run tests/components/result-page.test.tsx -t "shows the complete personalised profile and calculated neighbour|keeps the calculated percentages unchanged when the language changes"
```

Expected: both selected tests fail because `ProfileHero` still renders the alternate-language name.

- [x] **Step 3: Implement the minimal component change**

In `src/features/results/profile-hero.tsx`, remove:

```tsx
const otherName = resolveText(profile.name, locale === 'zh-CN' ? 'en-GB' : 'zh-CN');
```

Replace the heading wrapper:

```tsx
<div>
  <h1 className="text-balance text-4xl font-black leading-tight sm:text-6xl">{name}</h1>
  <p className="mt-2 text-xl font-semibold text-[var(--ink-muted)]">{otherName}</p>
</div>
```

with the heading alone:

```tsx
<h1 className="text-balance text-4xl font-black leading-tight sm:text-6xl">{name}</h1>
```

- [x] **Step 4: Run the focused tests and verify GREEN**

Run the Step 2 command again.

Expected: both selected tests pass with no warnings or errors.

- [x] **Step 5: Run regression verification**

Run:

```powershell
& .\node_modules\.bin\vitest.cmd run
```

Expected: all test files pass.

Run:

```powershell
& .\node_modules\.bin\eslint.cmd src/features/results/profile-hero.tsx tests/components/result-page.test.tsx
```

Expected: exit code 0 with no lint errors.

Stop the currently running local preview before rebuilding, then run:

```powershell
& "C:\Users\Symon\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" "node_modules\next\dist\bin\next" build
```

Expected: production build completes successfully. Restart the local production preview on port 3000 and verify the result page in both languages.

- [x] **Step 6: Commit only the focused implementation files**

```powershell
git add -- tests/components/result-page.test.tsx src/features/results/profile-hero.tsx
git commit -m "fix: remove result profile translation subtitle"
```

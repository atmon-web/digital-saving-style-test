# Homepage Copy and Digital Etiquette Tips Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bilingual homepage title and introduction exactly as supplied, and replace only the existing result-page suggestion module with the correct fixed explanation and one of 16 code-matched bilingual digital-etiquette tips.

**Architecture:** Keep the current `TestSettings` and `SavingProfile.advice` contracts. Update the bundled seed and Supabase initialization seed, then localize the existing result section using the active locale; no new schema fields or result-page components are required.

**Tech Stack:** Next.js 16, React 19, TypeScript, Zod, Vitest, Testing Library, Supabase SQL seed data

**Status:** Completed on 2026-08-03. All four tasks were implemented and verified with 315 passing tests, lint, a production build, and bilingual browser checks.

## Global Constraints

- Homepage Chinese title must be exactly `你如何与自己保存的数字内容相处？`.
- Homepage English title must be exactly `How Do You Live with the Digital Things You Save?`.
- Homepage Chinese introduction must be exactly `用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。`.
- Homepage English introduction must be exactly `Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.`.
- Change only the existing suggestion module on the result page; preserve strengths, challenges, descriptions, images, scores, neighbour cards, share cards, and navigation.
- Chinese pages show only Chinese module copy and advice; English pages show only English module copy and advice.
- All 16 personalised advice pairs must match `C:/Users/Symon/Desktop/Stage 3/网页设计/你的数字礼仪小建议.docx` byte-for-byte after UTF-8 encoding.

---

### Task 1: Exact bilingual homepage copy

**Files:**
- Modify: `tests/components/assessment-flow.test.tsx`
- Modify: `src/content/seed/settings.ts`
- Modify: `supabase/seed.sql`

**Interfaces:**
- Consumes: `TestSettings.homeTitle`, `TestSettings.homeDescription`, `AssessmentHomeScreen`, and `LanguageSwitch`.
- Produces: The same settings contract with the four approved strings.

- [ ] **Step 1: Add the failing bilingual homepage test**

Add a focused test beside the existing homepage illustration test:

```tsx
it('renders the approved homepage title and introduction in both languages', async () => {
  const user = userEvent.setup();
  render(
    <FlowHarness createSessionOnMount={false}>
      <AssessmentHomeScreen />
    </FlowHarness>,
  );

  expect(screen.getByRole('heading', { name: '你如何与自己保存的数字内容相处？' }))
    .toBeInTheDocument();
  expect(screen.getByText('用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。'))
    .toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'English' }));

  expect(screen.getByRole('heading', { name: 'How Do You Live with the Digital Things You Save?' }))
    .toBeInTheDocument();
  expect(screen.getByText('Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.'))
    .toBeInTheDocument();
});
```

- [ ] **Step 2: Run the focused test and verify RED**

Run:

```powershell
& .\node_modules\.bin\vitest.cmd run tests/components/assessment-flow.test.tsx -t "renders the approved homepage title and introduction in both languages"
```

Expected: FAIL because the current title and introduction use the old copy.

- [ ] **Step 3: Replace the four settings strings**

Update `src/content/seed/settings.ts`:

```tsx
homeTitle: {
  zhCN: '你如何与自己保存的数字内容相处？',
  enGB: 'How Do You Live with the Digital Things You Save?',
},
homeDescription: {
  zhCN: '用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。',
  enGB: 'Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.',
},
```

Replace the same four values in the `public.test_settings` row in `supabase/seed.sql`.

- [ ] **Step 4: Run the focused test and verify GREEN**

Run the Step 2 command again.

Expected: PASS.

---

### Task 2: Exact 16-profile bilingual etiquette advice data

**Files:**
- Create: `tests/unit/etiquette-tip-content.test.ts`
- Modify: `src/content/seed/profiles.ts`
- Modify: `supabase/seed.sql`

**Interfaces:**
- Consumes: `seedContent.profiles`, `SavingProfile.code`, and `SavingProfile.advice`.
- Produces: Exactly one non-empty Chinese and English advice paragraph for each code from `AAAA` through `BBBB`.

- [ ] **Step 1: Add the failing source-of-truth hash test**

Create `tests/unit/etiquette-tip-content.test.ts` with this independently extracted mapping from the Word document:

```tsx
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { seedContent } from '@/src/content/seed';

const EXPECTED_HASHES = {
  AAAA: { zhCN: '2ed51cd2ce2ec00561aacdcd6a6239254587047b81f59699669071be78dfb828', enGB: '2b485b7518ac4934068d043721eb167f860142af75fed4ed80e33317b10cc468' },
  AAAB: { zhCN: '8b598fe4f1cccff98a8b00a80bbe907baabe68b019325aa419fff3814833d041', enGB: 'a0b0088df3c638b4560f989134f670231b9817ffae499e633b1434b9e2212c12' },
  AABA: { zhCN: '5f76bce2ce7ea004286e6197ba90ef3f72308ccb5f647449c6c3c2ffffa23b5c', enGB: '9506d659a0ad107d52ebb0de00ffbd870cc1e8e69f3d83fb5ba3a2f4e9b90db1' },
  AABB: { zhCN: '51ffcb8929b17bccd17ad8ca67a0e78501d56e0a810865e354dccffb4044b988', enGB: 'a6e1bba60254b5ef9bb1d4907c0621af778489f72c4af0533f2ca8f01560b6b7' },
  ABAA: { zhCN: 'd85a691c2dfc9a7f0b7782a7a1700ebe2182f4d9da96c1b1de5e6792a0857f92', enGB: 'e5b9c549e0ca47889fb997e740d91ae108deb6c88d5e2bcb7acd4e15d13453b1' },
  ABAB: { zhCN: '39e17f8f34471c4cf643fab552640e6acba48284df07cf944b25afcc442ebbd3', enGB: 'b2e5221ea13da321de9e488085e8458fd411e8d74c413fc130f6847c516e572b' },
  ABBA: { zhCN: '472ec397c840f233a2c90171905f42ad418d46747c3335275186390e826c1cfe', enGB: '14174d415c5472b10e7be4b5c666a922417218acd030b41f32c03a1c541ec9cd' },
  ABBB: { zhCN: '78e6983e65ce837b0572b075cbc3b775d80f1bb9deba01e6eac6ebc53c30027b', enGB: 'c9ff993117ed11ec82e83d61a3e2d2204c697bd59545d036503bf5206064ca8b' },
  BAAA: { zhCN: '7d8ec3ffac4552ad7ff0b3f6028043961eb92424f291829f8425ff723bfb6b31', enGB: 'fb3fdce388b9b645c57faa3fdedeb5e0331ff36d37fa4e26538b2079e460ddf1' },
  BAAB: { zhCN: 'd1e43b3739bf563650579c9a10684c1ae922ec3fec6a3500d1eabadd4f14bcdb', enGB: 'b4d4d705809c776439955921e23887046ed340af8d00dd7b3806cb5b7d43a106' },
  BABA: { zhCN: '1bcb872bfb8e130bb361981e27d46eae58579fd65a6ecb7796d60dfb2492734e', enGB: 'e4841cd9ed367b1024df5668082ed0555f03867e3b01abd096c032c52234ccd1' },
  BABB: { zhCN: '2bcaf3f39e875edbf0638bf3ba7eb82e992dd79addb1d2580b73aa2a2cb84c02', enGB: 'ca781ce05a81408a282944ba8bd62693c83bf283dd998b3556548db116589c3a' },
  BBAA: { zhCN: '432a886db4a008e6f3473ee76e54219634003302ec8629d1d4dd973f3e68e84d', enGB: '6aa47e27f1e7329411242f9b5d4f8650c49370f2a9710ac99439f57f7132a826' },
  BBAB: { zhCN: '428e535553aea4dff7d71a3f3eea02b65eeeb456f4001fe1e65763b303a37c0f', enGB: 'ab097ce2221a5c4b7953c20adbb18e3a4d3f57bcf37907f47739f55bf5d38811' },
  BBBA: { zhCN: 'f78564800d215eb78ce428606338a002e812e2fbd181fd42dcea6d12ad4a99a0', enGB: '16ae594f5bb4b3efb183d3272c4be431d6faa6f77c4299e4a4e7ffc1dc1803fe' },
  BBBB: { zhCN: 'd9948414cfc674dbe7440eb26e59a7f7aa473dbcff3df429afcd46d3cbf3801c', enGB: 'a722e87cb4bc56e73efa2a48d88fd0a2a7f1f14b18fbf088222530f36adecd32' },
} as const;

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

describe('digital etiquette tip content', () => {
  it('matches the approved Chinese and English advice for all 16 result codes', () => {
    expect(seedContent.profiles).toHaveLength(16);

    for (const profile of seedContent.profiles) {
      const expected = EXPECTED_HASHES[profile.code];
      expect(expected, `${profile.code} must have an approved mapping`).toBeDefined();
      expect(sha256(profile.advice.zhCN), `${profile.code} Chinese advice`).toBe(expected.zhCN);
      expect(sha256(profile.advice.enGB), `${profile.code} English advice`).toBe(expected.enGB);
    }
  });
});
```

- [ ] **Step 2: Run the content test and verify RED**

Run:

```powershell
& .\node_modules\.bin\vitest.cmd run tests/unit/etiquette-tip-content.test.ts
```

Expected: FAIL on the first old advice hash.

- [ ] **Step 3: Replace all 16 advice pairs from the source document**

For each numbered document section, copy the Chinese paragraph under `你的数字礼仪小建议` and the English paragraph under `Your Digital Etiquette Tip` verbatim into the matching code's `advice.zhCN` and `advice.enGB` in `src/content/seed/profiles.ts`.

Use this exact code order and name cross-check:

```text
AAAA 数字仓鼠 / Digital Hamster
AAAB 宝藏潜水员 / Treasure Diver
AABA 临时捕手 / Catch-and-Release Collector
AABB 灵感冲浪手 / Inspiration Surfer
ABAA 深库档案员 / Deep Archivist
ABAB 云端图书馆长 / Cloud Librarian
ABBA 秩序园丁 / Order Gardener
ABBB 信息指挥家 / Information Conductor
BAAA 抽屉珍藏家 / Drawer Keeper
BAAB 口袋寻宝家 / Pocket Treasure Hunter
BABA 轻装收藏家 / Light Collector
BABB 灵感侦察员 / Idea Scout
BBAA 私人博物馆长 / Private Museum Keeper
BBAB 知识花园主 / Knowledge Gardener
BBBA 极简档案师 / Minimal Archivist
BBBB 数字策展人 / Digital Curator
```

Replace the corresponding `advice_zh_cn` and `advice_en_gb` values for the same codes in `supabase/seed.sql` without changing the surrounding profile data.

- [ ] **Step 4: Run the content test and verify GREEN**

Run the Step 2 command again.

Expected: PASS for all 16 profile codes and both locales.

---

### Task 3: Replace only the result suggestion module

**Files:**
- Modify: `tests/components/result-page.test.tsx`
- Modify: `src/features/results/result-page.tsx`

**Interfaces:**
- Consumes: active `Locale` and `SavingProfile.advice`.
- Produces: the existing full-width result section with a localized etiquette heading, fixed explanation, and personalised advice.

- [ ] **Step 1: Add failing Chinese and English module assertions**

In the Chinese personalised-result test, assert:

```tsx
const etiquetteTip = screen.getByRole('region', { name: '你的数字礼仪小建议' });
expect(within(etiquetteTip).getByRole('heading', { name: '你的数字礼仪小建议' }))
  .toBeInTheDocument();
expect(etiquetteTip).toHaveTextContent('这些建议不是要求用户变成另一种类型，而是帮助每一种保存方式更照顾未来的自己、共同使用文件的人，以及不必要的数字存储。');
expect(etiquetteTip).toHaveTextContent('你的系统可能很完整，但别人不一定知道该从哪里开始。');
expect(screen.queryByRole('region', { name: '一个小建议' })).not.toBeInTheDocument();
```

After switching to English in the existing language-switch test, assert:

```tsx
const etiquetteTip = screen.getByRole('region', { name: 'Your Digital Etiquette Tip' });
expect(within(etiquetteTip).getByRole('heading', { name: 'Your Digital Etiquette Tip' }))
  .toBeInTheDocument();
expect(etiquetteTip).toHaveTextContent('These suggestions are not about changing your saving style.');
expect(etiquetteTip).toHaveTextContent('Your system may be well organised, but other people may not know where to begin.');
expect(screen.queryByRole('region', { name: 'One gentle suggestion' })).not.toBeInTheDocument();
```

- [ ] **Step 2: Run the focused result tests and verify RED**

Run:

```powershell
& .\node_modules\.bin\vitest.cmd run tests/components/result-page.test.tsx -t "shows the complete personalised profile and calculated neighbour|keeps the calculated percentages unchanged when the language changes"
```

Expected: FAIL because the module still has the old heading and no fixed explanation.

- [ ] **Step 3: Implement the localized module copy**

In `src/features/results/result-page.tsx`, replace only the existing suggestion section with:

```tsx
<section
  aria-label={locale === 'zh-CN' ? '你的数字礼仪小建议' : 'Your Digital Etiquette Tip'}
  className="rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--surface)] p-6 lg:col-span-2"
>
  <h2 className="text-2xl font-black">
    {locale === 'zh-CN' ? '你的数字礼仪小建议' : 'Your Digital Etiquette Tip'}
  </h2>
  <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
    {locale === 'zh-CN'
      ? '这些建议不是要求用户变成另一种类型，而是帮助每一种保存方式更照顾未来的自己、共同使用文件的人，以及不必要的数字存储。'
      : 'These suggestions are not about changing your saving style. They are small ways to help you care for your future self, share digital files more thoughtfully, and avoid unnecessary digital storage.'}
  </p>
  <p className="mt-4 text-lg leading-relaxed">
    {locale === 'zh-CN' ? profile.advice.zhCN : profile.advice.enGB}
  </p>
</section>
```

- [ ] **Step 4: Run the focused result tests and verify GREEN**

Run the Step 2 command again.

Expected: PASS.

---

### Task 4: Regression, production build, and local delivery

**Files:**
- Verify all files changed in Tasks 1–3.

**Interfaces:**
- Consumes: complete application and local production server.
- Produces: a verified local build at `http://127.0.0.1:3000/`.

- [ ] **Step 1: Run the complete unit/component suite**

```powershell
& .\node_modules\.bin\vitest.cmd run
```

Expected: all test files pass.

- [ ] **Step 2: Lint the changed TypeScript files**

```powershell
& .\node_modules\.bin\eslint.cmd src/content/seed/settings.ts src/content/seed/profiles.ts src/features/results/result-page.tsx tests/components/assessment-flow.test.tsx tests/components/result-page.test.tsx tests/unit/etiquette-tip-content.test.ts
```

Expected: exit code 0 with no lint errors.

- [ ] **Step 3: Stop the old preview, build, and restart locally**

Stop only the verified Node listener on port 3000. Then run:

```powershell
& "C:\Users\Symon\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" "node_modules\next\dist\bin\next" build
```

Expected: production build completes successfully. Restart `next start -p 3000` using the same bundled Node runtime.

- [ ] **Step 4: Verify visible bilingual behaviour**

In the local browser:

1. Confirm the exact Chinese homepage title and introduction.
2. Switch to English and confirm the exact English homepage title and introduction.
3. Open `/result/AAAB`; confirm the Chinese etiquette heading, fixed explanation, and Treasure Diver-specific Chinese advice.
4. Switch to English; confirm the English etiquette heading, fixed explanation, and Treasure Diver-specific English advice.
5. Confirm the old suggestion headings are absent.

- [ ] **Step 5: Commit focused implementation files**

Stage only the files changed by this implementation, preserving unrelated working-tree changes, and commit with:

```powershell
git commit -m "feat: add digital etiquette tips"
```

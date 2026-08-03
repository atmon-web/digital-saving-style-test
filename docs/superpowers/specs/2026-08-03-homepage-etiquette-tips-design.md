# Homepage Copy and Digital Etiquette Tips Design

Date: 2026-08-03

## Goal

Update the bilingual homepage title and introduction exactly as supplied, and replace only the existing result-page suggestion module with a bilingual digital-etiquette module whose personalised advice matches all 16 saving profiles in the supplied Word document.

## Homepage copy

Chinese title:

> 你如何与自己保存的数字内容相处？

English title:

> How Do You Live with the Digital Things You Save?

Chinese introduction:

> 用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。

English introduction:

> Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.

No other homepage copy, controls, illustration, or layout changes.

## Result-page module

Replace only the module currently labelled `一个小建议 / One gentle suggestion`.

New Chinese heading:

> 你的数字礼仪小建议

New English heading:

> Your Digital Etiquette Tip

Directly below the heading, show the fixed explanation in the active language.

Chinese fixed explanation:

> 这些建议不是要求用户变成另一种类型，而是帮助每一种保存方式更照顾未来的自己、共同使用文件的人，以及不必要的数字存储。

English fixed explanation:

> These suggestions are not about changing your saving style. They are small ways to help you care for your future self, share digital files more thoughtfully, and avoid unnecessary digital storage.

Below the fixed explanation, show the personalised advice for the active result code and active language. The exact Chinese and English paragraphs come from `C:/Users/Symon/Desktop/Stage 3/网页设计/你的数字礼仪小建议.docx`.

## Profile mapping

The document sections map to result codes as follows:

1. `AAAA` — 数字仓鼠 / Digital Hamster
2. `AAAB` — 宝藏潜水员 / Treasure Diver
3. `AABA` — 临时捕手 / Catch-and-Release Collector
4. `AABB` — 灵感冲浪手 / Inspiration Surfer
5. `ABAA` — 深库档案员 / Deep Archivist
6. `ABAB` — 云端图书馆长 / Cloud Librarian
7. `ABBA` — 秩序园丁 / Order Gardener
8. `ABBB` — 信息指挥家 / Information Conductor
9. `BAAA` — 抽屉珍藏家 / Drawer Keeper
10. `BAAB` — 口袋寻宝家 / Pocket Treasure Hunter
11. `BABA` — 轻装收藏家 / Light Collector
12. `BABB` — 灵感侦察员 / Idea Scout
13. `BBAA` — 私人博物馆长 / Private Museum Keeper
14. `BBAB` — 知识花园主 / Knowledge Gardener
15. `BBBA` — 极简档案师 / Minimal Archivist
16. `BBBB` — 数字策展人 / Digital Curator

The profile code is the authoritative key. Chinese pages use only the Chinese advice for that code; English pages use only the English advice.

## Data and component boundaries

- Replace homepage copy in the existing bilingual settings data.
- Replace each profile's existing `advice` values with the exact bilingual paragraphs from the Word document.
- Keep the existing `SavingProfile.advice` data shape and admin editing fields; do not add a database column or new profile field.
- Keep bundled TypeScript seed data and Supabase initialization seed data aligned for local use and fresh deployments.
- Change only the heading and contents of the existing suggestion section in `ResultPage`.
- Do not modify strengths, challenges, profile descriptions, profile names, illustrations, dimension scores, neighbour cards, share cards, or result navigation.

## Error handling

All 16 profile records already require non-empty Chinese and English advice. Existing schema validation remains unchanged. A table-driven regression test will fail if a result code is missing, mismatched, or contains an empty locale value.

## Testing

- Assert the exact Chinese and English homepage title and introduction.
- Assert the new result-module heading and fixed explanation in both languages.
- Assert all 16 codes map to the exact Chinese and English advice paragraphs from the source document.
- Assert the old suggestion heading is absent.
- Run the complete test suite, lint the changed files, build the production app, and verify the local homepage and a representative bilingual result page in the browser.

## Acceptance criteria

1. Homepage title and introduction exactly match the four supplied strings in the active language.
2. The former suggestion module is titled `你的数字礼仪小建议` in Chinese and `Your Digital Etiquette Tip` in English.
3. The fixed explanation appears above the personalised advice in the active language.
4. Each of the 16 result codes shows the exact matching advice from the document, with no Chinese/English crossover.
5. All other homepage and result-page content and behaviour remain unchanged.

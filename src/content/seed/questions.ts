import { questionSchema, type Dimension, type Question, type ScoringDirection } from '@/src/domain/types';

export const QUESTION_RULES: Record<Question['id'], readonly [Dimension, ScoringDirection]> = {
  q1: ['collection', 'reverse'], q2: ['revisiting', 'forward'],
  q3: ['organization', 'reverse'], q4: ['retention', 'forward'],
  q5: ['collection', 'forward'], q6: ['revisiting', 'reverse'],
  q7: ['organization', 'forward'], q8: ['retention', 'reverse'],
  q9: ['collection', 'reverse'], q10: ['revisiting', 'forward'],
  q11: ['organization', 'reverse'], q12: ['retention', 'forward'],
  q13: ['collection', 'forward'], q14: ['revisiting', 'reverse'],
  q15: ['organization', 'forward'], q16: ['retention', 'reverse'],
  q17: ['collection', 'reverse'], q18: ['revisiting', 'forward'],
  q19: ['organization', 'reverse'], q20: ['retention', 'forward'],
  q21: ['collection', 'forward'], q22: ['revisiting', 'reverse'],
  q23: ['organization', 'forward'], q24: ['retention', 'reverse'],
};

const QUESTION_TEXTS = [
  {
    zhCN: '看到一张图片、一个链接或一段文字，觉得“以后也许有用”，我通常会先保存下来。',
    enGB: 'When I see an image, link or passage that might be useful later, I usually save it first.',
  },
  {
    zhCN: '我经常回到相册、收藏夹或文件中，寻找以前保存过的内容。',
    enGB: 'I often return to my photos, bookmarks or files to find things I saved before.',
  },
  {
    zhCN: '文件最后放在哪里，通常取决于当时哪里最顺手。',
    enGB: 'Where a file ends up usually depends on what is most convenient at the time.',
  },
  {
    zhCN: '发现内容已经过时、重复或没有价值时，我通常会把它删除。',
    enGB: 'When I notice something is outdated, duplicated or no longer useful, I usually delete it.',
  },
  {
    zhCN: '保存之前，我会先问自己：“我真的需要留下它吗？”',
    enGB: 'Before saving something, I ask myself whether I really need to keep it.',
  },
  {
    zhCN: '很多内容保存以后，我就很少再打开了。',
    enGB: 'Once I save something, I rarely open it again.',
  },
  {
    zhCN: '不同类型的内容，在我的数字空间里通常有比较固定的位置。',
    enGB: 'Different types of content usually have fairly consistent places in my digital space.',
  },
  {
    zhCN: '即使一份内容已经很久没有使用，我也不太愿意删除它。',
    enGB: 'Even if I have not used something for a long time, I am reluctant to delete it.',
  },
  {
    zhCN: '即使已经保存过类似的内容，我仍然可能再保存一份。',
    enGB: 'Even if I have saved something similar before, I may save another copy.',
  },
  {
    zhCN: '我会把以前保存的内容重新用于学习、工作、创作、分享或作决定。',
    enGB: 'I reuse things I saved before for learning, work, creating, sharing or making decisions.',
  },
  {
    zhCN: '我的桌面、下载文件夹、相册和收藏夹里，经常各自散落着一些内容。',
    enGB: 'Content is often scattered across my desktop, downloads, photos and bookmarks.',
  },
  {
    zhCN: '我会主动清理截图、下载文件、照片、邮件或收藏内容。',
    enGB: 'I actively clear out screenshots, downloads, photos, emails or saved items.',
  },
  {
    zhCN: '面对几份相似内容时，我通常只保留最好或最完整的一份。',
    enGB: 'When I have several similar items, I usually keep only the best or most complete one.',
  },
  {
    zhCN: '我常常记得自己曾经保存过某样东西，却很少真的回去找它。',
    enGB: 'I often remember saving something, but rarely go back to look for it.',
  },
  {
    zhCN: '保存重要内容时，我通常会立即命名、分类或放进合适的位置。',
    enGB: 'When I save something important, I usually name, categorise or file it straight away.',
  },
  {
    zhCN: '更换设备或平台时，我倾向于把以前的内容也一起迁移和保留下来。',
    enGB: 'When changing devices or platforms, I tend to move and keep my older content too.',
  },
  {
    zhCN: '为了避免以后找不到，我宁愿先保存，再决定是否需要。',
    enGB: 'To avoid losing something later, I would rather save it first and decide whether I need it afterwards.',
  },
  {
    zhCN: '我保存一份内容，通常是因为近期真的准备使用它。',
    enGB: 'I usually save something because I genuinely plan to use it soon.',
  },
  {
    zhCN: '只要以后能够搜索到，我不太介意内容是否整理得很整齐。',
    enGB: 'As long as I can search for it later, I do not mind whether my content is neatly organised.',
  },
  {
    zhCN: '当数字空间开始变得拥挤时，我会删除不再需要的内容。',
    enGB: 'When my digital space starts to feel crowded, I delete things I no longer need.',
  },
  {
    zhCN: '如果一份内容没有明确用途，我通常不会保存它。',
    enGB: 'If something has no clear purpose, I usually do not save it.',
  },
  {
    zhCN: '除非偶然看到，否则我很少主动翻看过去保存的内容。',
    enGB: 'Unless I happen across it, I rarely browse things I saved in the past.',
  },
  {
    zhCN: '即使过了一段时间，我通常仍然能通过自己的分类方式快速找到内容。',
    enGB: 'Even after some time, I can usually find things quickly using my own filing system.',
  },
  {
    zhCN: '面对可能有纪念意义或未来价值的内容，我宁愿保留，也不想承担删错的风险。',
    enGB: 'If something might have sentimental or future value, I would rather keep it than risk deleting it by mistake.',
  },
] as const;

export const questions: Question[] = QUESTION_TEXTS.map((text, index) => {
  const id = `q${index + 1}` as const;
  const [dimension, scoringDirection] = QUESTION_RULES[id];

  return questionSchema.parse({
    id,
    order: index + 1,
    text,
    dimension,
    scoringDirection,
    active: true,
    version: 'v1',
  });
});

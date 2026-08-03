import { followUpQuestionSchema, type FollowUpQuestion } from '@/src/domain/types';

export const followUps: FollowUpQuestion[] = followUpQuestionSchema.array().parse([
  {
    dimension: 'collection',
    prompt: {
      zhCN: '你在网上看到一份很长的灵感合集，其中只有一部分可能会用到。你更可能：',
      enGB: 'You find a long collection of ideas online, but only some may be useful. You are more likely to:',
    },
    optionA: {
      zhCN: '先把整份内容保存下来，以后再慢慢筛选。',
      enGB: 'Save the whole collection first and sort through it later.',
    },
    optionB: {
      zhCN: '现在就选出真正喜欢或需要的部分，只保存这些。',
      enGB: 'Choose the parts you genuinely like or need now, and save only those.',
    },
    active: true,
    version: 'v1',
  },
  {
    dimension: 'organization',
    prompt: {
      zhCN: '你刚刚为一个新项目下载了很多图片和文件。你更可能：',
      enGB: 'You have just downloaded lots of images and files for a new project. You are more likely to:',
    },
    optionA: {
      zhCN: '暂时留在下载文件夹里，需要时通过搜索或记忆寻找。',
      enGB: 'Leave them in Downloads for now and find them later through search or memory.',
    },
    optionB: {
      zhCN: '马上建立项目文件夹，并按照内容进行命名和分类。',
      enGB: 'Create a project folder straight away, then name and organise them by content.',
    },
    active: true,
    version: 'v1',
  },
  {
    dimension: 'retention',
    prompt: {
      zhCN: '你发现一个已经一年没有打开的旧项目文件夹。你更可能：',
      enGB: 'You find an old project folder that you have not opened for a year. You are more likely to:',
    },
    optionA: {
      zhCN: '完整保留下来，因为未来仍可能需要或值得纪念。',
      enGB: 'Keep it intact because it may still be useful or meaningful in future.',
    },
    optionB: {
      zhCN: '检查其中的内容，删除重复、过时或不再需要的部分。',
      enGB: 'Review it and delete anything duplicated, outdated or no longer needed.',
    },
    active: true,
    version: 'v1',
  },
  {
    dimension: 'revisiting',
    prompt: {
      zhCN: '你突然有了一段空闲时间。面对自己过去保存的照片、笔记和收藏，你更可能：',
      enGB: 'You suddenly have some free time. Looking at photos, notes and bookmarks you saved before, you are more likely to:',
    },
    optionA: {
      zhCN: '很少主动打开，通常继续浏览新的内容。',
      enGB: 'Rarely open them on purpose and usually continue browsing new things.',
    },
    optionB: {
      zhCN: '偶尔翻一翻，并从中重新发现、使用或分享一些东西。',
      enGB: 'Browse them occasionally and rediscover, use or share something from them.',
    },
    active: true,
    version: 'v1',
  },
]);

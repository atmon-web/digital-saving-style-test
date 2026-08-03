import { PROFILE_IMAGE_BY_CODE } from '@/src/domain/profile-mapping';
import { savingProfileSchema, type SavingProfile } from '@/src/domain/types';

type ProfileDefinition = Omit<SavingProfile, 'image' | 'published' | 'sortOrder' | 'version'>;

const PROFILE_DEFINITIONS: readonly ProfileDefinition[] = [
  {
    code: 'AAAA',
    name: { zhCN: '数字仓鼠', enGB: 'Digital Hamster' },
    tagline: { zhCN: '“先存下来，未来总会有用。”', enGB: '“Save it now; it may be useful one day.”' },
    description: {
      zhCN: '你遇到感兴趣或可能有用的内容时，通常会先保存下来。它们自然地散落在相册、收藏夹和不同设备里，你不太愿意删除，也不一定经常回看。对你来说，保存是在为未来保留可能性，也是一种让人安心的数字安全感。',
      enGB: 'When something looks interesting or potentially useful, you tend to save it first. It naturally spreads across photos, bookmarks and devices; you are reluctant to delete it and may not revisit it often. Saving keeps future possibilities open and offers a reassuring sense of digital security.',
    },
    strengths: {
      zhCN: ['不容易错过可能有价值的内容', '能够积累丰富的个人资料'],
      enGB: ['Rarely misses potentially valuable material', 'Builds a rich personal archive'],
    },
    challenges: {
      zhCN: ['保存的速度有时会超过整理的速度', '可能拥有很多一直没有打开的“未来会看”'],
      enGB: ['Saving can outpace organising', 'Many “read later” items may remain unopened'],
    },
    advice: {
      zhCN: '每周只整理一次“最近保存”，不用整理全部历史内容。',
      enGB: 'Sort only your recently saved items once a week; there is no need to reorganise your whole history.',
    },
  },
  {
    code: 'AAAB',
    name: { zhCN: '宝藏潜水员', enGB: 'Treasure Diver' },
    tagline: { zhCN: '“我的混乱里，藏着只有我知道的路线。”', enGB: '“My mess contains routes that only I know.”' },
    description: {
      zhCN: '你喜欢广泛收集，也会经常回到自己的收藏中寻找资料。虽然它们没有严格的分类，但你擅长通过记忆、关键词和熟悉的线索找到需要的东西。别人看到的可能是一片海，你看到的却是一张只有自己读得懂的藏宝图。',
      enGB: 'You enjoy collecting widely and often return to your archive for material. It may not be strictly organised, but memory, keywords and familiar clues help you find what you need. Others may see an ocean; you see a treasure map that only you can read.',
    },
    strengths: {
      zhCN: ['能够积累丰富的个人资料', '善于重新调用过去的信息'],
      enGB: ['Builds a rich personal archive', 'Skilled at reusing past material'],
    },
    challenges: {
      zhCN: ['收藏系统比较依赖个人记忆', '内容分散时可能需要更久才能找到'],
      enGB: ['The collection depends heavily on personal memory', 'Scattered items can take longer to find'],
    },
    advice: {
      zhCN: '给最重要的收藏增加一个“常用”或“最喜欢”标签。',
      enGB: 'Add a “frequent” or “favourite” tag to the items that matter most.',
    },
  },
  {
    code: 'AABA',
    name: { zhCN: '临时捕手', enGB: 'Catch-and-Release Collector' },
    tagline: { zhCN: '“先接住，再决定要不要留下。”', enGB: '“Catch it first, then decide whether to keep it.”' },
    description: {
      zhCN: '你不想错过眼前可能有价值的内容，所以经常先顺手保存，但不会把所有东西永久留下。过一段时间，你会进行一次集中清理。你的数字空间更像一个临时中转站，而不是需要长期维护的档案馆。',
      enGB: 'You do not want to miss something that may be valuable, so you often save it in the moment without keeping everything forever. After a while, you carry out a focused clear-out. Your digital space is more of a temporary transfer point than a permanent archive.',
    },
    strengths: {
      zhCN: ['能够及时接住潜在价值', '敢于放下失去价值的内容'],
      enGB: ['Captures potential value in the moment', 'Can let go of material that has lost its value'],
    },
    challenges: {
      zhCN: ['临时区域有时会迅速堆满', '集中清理前内容可能不容易找到'],
      enGB: ['Temporary holding areas can fill quickly', 'Items may be hard to find before the next clear-out'],
    },
    advice: {
      zhCN: '只设一个“临时保存”入口，并安排每周一次的十分钟清理。',
      enGB: 'Use one “temporary saves” inbox and give it a ten-minute clear-out once a week.',
    },
  },
  {
    code: 'AABB',
    name: { zhCN: '灵感冲浪手', enGB: 'Inspiration Surfer' },
    tagline: { zhCN: '“看到就存，用完就走。”', enGB: '“Save it when it appears, use it, then move on.”' },
    description: {
      zhCN: '你习惯在信息流中快速捕捉图片、链接和灵感，并很快把它们用在当下的任务或兴趣中。你不愿花太多时间建立复杂的分类系统，用过的内容也可以及时清理。你的收藏不是仓库，而是一张不断变化的工作台。',
      enGB: 'You quickly catch images, links and ideas as they pass through your feeds, then put them to use in current tasks or interests. You prefer not to spend too much time on complex filing, and you can clear material once it has served its purpose. Your collection is a changing workbench, not a warehouse.',
    },
    strengths: {
      zhCN: ['能够快速捕捉并使用灵感', '敢于放下已经完成使命的内容'],
      enGB: ['Captures and uses inspiration quickly', 'Lets go once material has served its purpose'],
    },
    challenges: {
      zhCN: ['过去的好内容可能不容易再次找到', '快速清理偶尔会带走仍有价值的素材'],
      enGB: ['Good past material may be difficult to find again', 'Fast clear-outs can occasionally remove useful material'],
    },
    advice: {
      zhCN: '给正在使用的素材加一个简单的项目标签，结束后再统一清理。',
      enGB: 'Give active material one simple project tag, then clear it together when the project ends.',
    },
  },
  {
    code: 'ABAA',
    name: { zhCN: '深库档案员', enGB: 'Deep Archivist' },
    tagline: { zhCN: '“万物都有位置，时间会替我保管。”', enGB: '“Everything has a place, and time will keep it for me.”' },
    description: {
      zhCN: '你愿意保存大量内容，也会认真为它们安排清楚的位置。即使很多资料暂时不会被打开，你仍然希望它们被完整、有序地保留下来。你建立的不是普通收藏夹，而是一座安静、可靠的私人档案库。',
      enGB: 'You are willing to save a great deal and carefully give everything a clear place. Even when material will not be opened for some time, you want it preserved completely and in order. You are building a quiet, dependable private archive rather than an ordinary bookmarks folder.',
    },
    strengths: {
      zhCN: ['能够维持清晰的数字秩序', '善于完整保留长期资料'],
      enGB: ['Maintains a clear digital order', 'Preserves long-term material thoroughly'],
    },
    challenges: {
      zhCN: ['档案规模可能持续增长', '很多资料虽然整齐却很少被打开'],
      enGB: ['The archive can keep growing', 'Much of the well-filed material may rarely be opened'],
    },
    advice: {
      zhCN: '把资料分成“活跃”和“归档”两层，只定期检查活跃层。',
      enGB: 'Split material into “active” and “archive” layers, and review only the active layer regularly.',
    },
  },
  {
    code: 'ABAB',
    name: { zhCN: '云端图书馆长', enGB: 'Cloud Librarian' },
    tagline: { zhCN: '“我的收藏不是库存，而是随时可调用的知识库。”', enGB: '“My collection is not stock; it is a knowledge base ready to use.”' },
    description: {
      zhCN: '你不仅收集得多，也会认真分类、长期保存并反复调用。你喜欢建立完整的个人资料体系，让过去保存的内容在未来继续发挥作用。你的数字空间就像一座持续扩建、同时保持开放的私人图书馆。',
      enGB: 'You collect widely, organise carefully, keep things for the long term and return to them often. You enjoy building a complete personal information system so past saves continue to be useful. Your digital space resembles a private library that keeps expanding while remaining open for use.',
    },
    strengths: {
      zhCN: ['能够积累完整的个人知识库', '善于重新调用过去的信息'],
      enGB: ['Builds a comprehensive personal knowledge base', 'Skilled at reusing past material'],
    },
    challenges: {
      zhCN: ['维护完整系统会占用时间', '内容增长后可能出现重复或过细分类'],
      enGB: ['Maintaining a complete system takes time', 'Growth can create duplicates or overly detailed categories'],
    },
    advice: {
      zhCN: '给最重要的收藏增加一个“常用”标签，让核心资料始终容易调用。',
      enGB: 'Add a “frequent” tag to your most important items so core material stays easy to reach.',
    },
  },
  {
    code: 'ABBA',
    name: { zhCN: '秩序园丁', enGB: 'Order Gardener' },
    tagline: { zhCN: '“先让一切归位，再决定哪些值得留下。”', enGB: '“Put everything in place, then decide what deserves to stay.”' },
    description: {
      zhCN: '你会接收很多内容，但不喜欢数字空间失去秩序。你愿意花时间整理、归类和定期清除不再需要的资料。即使不会频繁回看，你仍然享受维护系统的过程，就像定期修剪一座信息花园。',
      enGB: 'You take in plenty of content but dislike letting your digital space lose its order. You are willing to organise, categorise and regularly clear material you no longer need. Even if you do not revisit it often, you enjoy tending the system like an information garden.',
    },
    strengths: {
      zhCN: ['能够维持清晰的数字秩序', '敢于定期清除失去价值的内容'],
      enGB: ['Maintains a clear digital order', 'Regularly removes material that has lost its value'],
    },
    challenges: {
      zhCN: ['整理本身有时会消耗不少时间', '维护得很好的内容也可能很少被使用'],
      enGB: ['Organising itself can take considerable time', 'Well-maintained material may still go unused'],
    },
    advice: {
      zhCN: '为整理设置固定时限，时间到了就保留当前的“足够好”。',
      enGB: 'Set a time limit for organising, then accept “good enough” when the time is up.',
    },
  },
  {
    code: 'ABBB',
    name: { zhCN: '信息指挥家', enGB: 'Information Conductor' },
    tagline: { zhCN: '“信息来得再多，在我这里也不会堵车。”', enGB: '“However much information arrives, it keeps moving here.”' },
    description: {
      zhCN: '你可以同时处理大量信息，并迅速完成保存、归类、调用和清理。你的收藏始终处于流动状态：有用的内容被及时使用，失去价值的内容则会退出系统。你不是单纯的收藏者，而是信息流的调度者。',
      enGB: 'You can handle large amounts of information while quickly saving, filing, using and clearing it. Your collection stays in motion: useful material is put to work and anything that loses value leaves the system. You are not simply a collector, but a coordinator of information flow.',
    },
    strengths: {
      zhCN: ['能够高效调度大量信息', '内容始终保持清晰和流动'],
      enGB: ['Coordinates large amounts of information efficiently', 'Keeps content clear and moving'],
    },
    challenges: {
      zhCN: ['快速处理有时会带来过早删除', '持续维护节奏可能让人疲惫'],
      enGB: ['Fast processing can sometimes lead to early deletion', 'Keeping up the pace can become tiring'],
    },
    advice: {
      zhCN: '清理前建立一个“暂不确定”文件夹，30天后再决定。',
      enGB: 'Before deleting, use a “not sure yet” folder and decide again after 30 days.',
    },
  },
  {
    code: 'BAAA',
    name: { zhCN: '抽屉珍藏家', enGB: 'Drawer Keeper' },
    tagline: { zhCN: '“我留下的不多，但每一件都有来历。”', enGB: '“I do not keep much, but everything has a story.”' },
    description: {
      zhCN: '你不会什么都保存，只会留下真正打动自己或具有特殊意义的内容。它们可能散落在不同角落，也不一定经常被打开，但你很少愿意删除。你的收藏像一个私人抽屉，数量不多，却装着难以替代的记忆。',
      enGB: 'You do not save everything, only things that genuinely move you or hold special meaning. They may be scattered and not opened often, but you are rarely willing to delete them. Your collection is like a private drawer: small, yet full of irreplaceable memories.',
    },
    strengths: {
      zhCN: ['收藏具有较高的个人意义', '能够保留难以替代的记忆'],
      enGB: ['Keeps a personally meaningful collection', 'Preserves irreplaceable memories'],
    },
    challenges: {
      zhCN: ['珍藏内容可能散落在不同角落', '重要内容不一定经常被重新打开'],
      enGB: ['Treasured items may be scattered', 'Important material may not be reopened often'],
    },
    advice: {
      zhCN: '为最有纪念意义的内容建立一个专门入口，不必整理其他所有东西。',
      enGB: 'Create one dedicated place for your most meaningful items without reorganising everything else.',
    },
  },
  {
    code: 'BAAB',
    name: { zhCN: '口袋寻宝家', enGB: 'Pocket Treasure Hunter' },
    tagline: { zhCN: '“真正重要的东西，我总能从口袋里翻出来。”', enGB: '“I can always pull what matters from my pocket.”' },
    description: {
      zhCN: '你只保存自己真正感兴趣或经常需要的内容。虽然没有复杂的文件夹体系，但你会反复使用这些收藏，也知道大致可以在哪里找到它们。你的数字空间像一个装满常用宝物的口袋，随意，却非常私人。',
      enGB: 'You save only what genuinely interests you or what you need often. There may be no elaborate folder system, but you reuse these items and roughly know where to find them. Your digital space is like a pocket of familiar treasures: informal, useful and deeply personal.',
    },
    strengths: {
      zhCN: ['收藏内容精简而实用', '善于重新调用常用信息'],
      enGB: ['Keeps a lean, useful collection', 'Skilled at reusing familiar material'],
    },
    challenges: {
      zhCN: ['寻找内容比较依赖个人记忆', '随手保存的宝物可能分散在不同位置'],
      enGB: ['Finding things relies on personal memory', 'Informally saved treasures may be spread across locations'],
    },
    advice: {
      zhCN: '只为最常用的内容增加两三个简单标签，不必建立复杂系统。',
      enGB: 'Add just two or three simple tags to your most-used material; no complex system is needed.',
    },
  },
  {
    code: 'BABA',
    name: { zhCN: '轻装收藏家', enGB: 'Light Collector' },
    tagline: { zhCN: '“只带现在需要的，不为未来背太多行李。”', enGB: '“Carry what you need now, not too much luggage for the future.”' },
    description: {
      zhCN: '你对保存比较谨慎，很少为了“也许以后有用”而留下大量内容。即使保存了，也可能在下一次清理中删掉。你不太依赖旧收藏，更习惯在需要时重新寻找，让自己的数字空间始终保持轻盈。',
      enGB: 'You are cautious about saving and rarely keep large amounts for a vague “maybe later”. Even saved items may disappear in the next clear-out. You rely less on old collections and prefer to search again when needed, keeping your digital space light.',
    },
    strengths: {
      zhCN: ['数字空间始终保持轻盈', '能够果断放下不再需要的内容'],
      enGB: ['Keeps digital space consistently light', 'Lets go decisively when material is no longer needed'],
    },
    challenges: {
      zhCN: ['需要时可能重复寻找相同资料', '一些未来有用或有纪念意义的内容可能被删掉'],
      enGB: ['May repeat the same searches later', 'Some future value or meaningful material may be deleted'],
    },
    advice: {
      zhCN: '对暂时拿不准的内容保留30天，再决定是否删除。',
      enGB: 'Keep uncertain items for 30 days before deciding whether to delete them.',
    },
  },
  {
    code: 'BABB',
    name: { zhCN: '灵感侦察员', enGB: 'Idea Scout' },
    tagline: { zhCN: '“需要时迅速收下，用完后及时放手。”', enGB: '“Gather it quickly when needed, then let it go.”' },
    description: {
      zhCN: '你只保存与当前目标有关的内容，并会很快把它们投入使用。你不追求长期收藏，也不需要建立庞大的分类体系。你的保存方式直接而灵活，像一支快速行动的小队：发现、使用，然后继续前进。',
      enGB: 'You save only what relates to your current goal and put it to use quickly. You do not aim for a long-term collection or need a large filing system. Your approach is direct and flexible, like a fast-moving scout: discover, use, then move on.',
    },
    strengths: {
      zhCN: ['能够围绕目标迅速收集和行动', '不会被庞大的收藏系统拖慢'],
      enGB: ['Collects and acts quickly around a goal', 'Avoids being slowed by a large archive'],
    },
    challenges: {
      zhCN: ['有价值的灵感不一定能长期积累', '任务结束后可能失去原来的背景线索'],
      enGB: ['Valuable ideas may not accumulate over time', 'Context can be lost after a task ends'],
    },
    advice: {
      zhCN: '每个项目结束时只留下三项最值得复用的素材。',
      enGB: 'At the end of each project, keep just three pieces of material worth reusing.',
    },
  },
  {
    code: 'BBAA',
    name: { zhCN: '私人博物馆长', enGB: 'Private Museum Keeper' },
    tagline: { zhCN: '“我保存的不是数量，而是值得被留下的东西。”', enGB: '“I preserve what deserves to remain, not sheer quantity.”' },
    description: {
      zhCN: '你对收藏有明确标准，只会留下真正重要、优质或有纪念意义的内容。它们会被认真整理并长期保存，即使平时很少打开。你的数字空间像一座私人博物馆，每件藏品都经过选择，也拥有自己的位置。',
      enGB: 'You have clear standards and keep only material that is important, high quality or meaningful. It is carefully organised and preserved for the long term, even if rarely opened. Your digital space resembles a private museum where every object is selected and has its place.',
    },
    strengths: {
      zhCN: ['收藏具有明确标准和个人意义', '重要内容得到清楚而长期的保管'],
      enGB: ['Keeps a meaningful collection with clear standards', 'Preserves important material clearly for the long term'],
    },
    challenges: {
      zhCN: ['精心保留的内容也可能很少被使用', '带有意义的内容往往很难删除'],
      enGB: ['Carefully kept material may still be rarely used', 'Meaningful items can be difficult to let go'],
    },
    advice: {
      zhCN: '每年选一个小区域复看一次，让珍藏重新进入视线。',
      enGB: 'Choose one small section to revisit each year and bring those treasures back into view.',
    },
  },
  {
    code: 'BBAB',
    name: { zhCN: '知识花园主', enGB: 'Knowledge Gardener' },
    tagline: { zhCN: '“每一份收藏，都在持续生长。”', enGB: '“Every item I keep continues to grow.”' },
    description: {
      zhCN: '你会慎重挑选内容，把它们整理进清晰的系统，并在未来不断回看、引用和补充。保存对你来说不是终点，而是理解、学习和创造的开始。你的收藏像一座知识花园，会随着使用逐渐形成新的连接。',
      enGB: 'You choose material carefully, organise it into a clear system, then keep returning to quote, extend and connect it. Saving is not the end for you, but the beginning of understanding, learning and making. Your collection is a knowledge garden that develops new connections through use.',
    },
    strengths: {
      zhCN: ['能够维持清晰而精选的知识系统', '善于让旧内容产生新的连接'],
      enGB: ['Maintains a clear and selective knowledge system', 'Creates new connections from older material'],
    },
    challenges: {
      zhCN: ['持续培育系统会占用时间', '分类过细时可能增加维护负担'],
      enGB: ['Continually tending the system takes time', 'Over-detailed categories can increase maintenance'],
    },
    advice: {
      zhCN: '每个月只选择一个主题复看和补充，不必同时照料整座花园。',
      enGB: 'Choose one theme to revisit and extend each month instead of tending the whole garden at once.',
    },
  },
  {
    code: 'BBBA',
    name: { zhCN: '极简档案师', enGB: 'Minimal Archivist' },
    tagline: { zhCN: '“留下必要的，也给空白留出位置。”', enGB: '“Keep what is necessary, and leave room for space.”' },
    description: {
      zhCN: '你希望数字空间既整洁又有意义，因此只保存少量必要内容，并定期检查和删除。即使不会频繁回看，你仍然在意系统是否清楚、干净和可控。对你来说，空白不是浪费，而是一种值得维护的秩序。',
      enGB: 'You want digital space to be both tidy and meaningful, so you keep only a small amount of necessary material and review it regularly. Even without frequent revisiting, you care that the system remains clear, clean and manageable. Empty space is not waste to you, but an order worth maintaining.',
    },
    strengths: {
      zhCN: ['数字空间清楚、干净而可控', '能够专注于少量真正必要的内容'],
      enGB: ['Keeps digital space clear, clean and manageable', 'Focuses on a small amount of genuinely necessary material'],
    },
    challenges: {
      zhCN: ['清理时可能失去有纪念意义的内容', '整齐保存的资料也不一定经常被调用'],
      enGB: ['Clear-outs can remove meaningful material', 'Neatly stored material may still be rarely used'],
    },
    advice: {
      zhCN: '清理前建立一个“暂不确定”文件夹，30天后再决定。',
      enGB: 'Before deleting, use a “not sure yet” folder and decide again after 30 days.',
    },
  },
  {
    code: 'BBBB',
    name: { zhCN: '数字策展人', enGB: 'Digital Curator' },
    tagline: { zhCN: '“保存、整理、使用和告别，都是选择的一部分。”', enGB: '“Saving, organising, using and letting go are all part of choosing.”' },
    description: {
      zhCN: '你会谨慎决定保存什么，为内容建立清晰的位置，并持续使用和更新自己的收藏。失去价值的内容也会被及时移除。你的数字空间不是被动堆积的仓库，而是一个经过选择、不断变化的个人展览。',
      enGB: 'You decide carefully what to save, give it a clear place, and keep using and updating your collection. Anything that loses its value is removed in good time. Your digital space is not a passive warehouse, but a selected and evolving personal exhibition.',
    },
    strengths: {
      zhCN: ['能够让收藏持续保持相关和可用', '保存、整理、使用与清理之间较为平衡'],
      enGB: ['Keeps the collection relevant and usable', 'Balances saving, organising, using and clearing'],
    },
    challenges: {
      zhCN: ['持续策展需要稳定投入精力', '标准过高时可能过早放弃仍有潜力的内容'],
      enGB: ['Ongoing curation requires steady effort', 'High standards can discard material that still has potential'],
    },
    advice: {
      zhCN: '每月安排一次轻量复看，只调整最常用和最需要更新的部分。',
      enGB: 'Schedule one light review each month and adjust only what is most used or most in need of updating.',
    },
  },
];

export const profiles: SavingProfile[] = PROFILE_DEFINITIONS.map((definition, index) => savingProfileSchema.parse({
  ...definition,
  image: {
    ...PROFILE_IMAGE_BY_CODE[definition.code],
    alt: {
      zhCN: `${definition.name.zhCN}角色插图`,
      enGB: `${definition.name.enGB} character illustration`,
    },
  },
  published: true,
  sortOrder: index + 1,
  version: 'v1',
}));

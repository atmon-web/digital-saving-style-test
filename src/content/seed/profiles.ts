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
      zhCN: '你不需要一次整理完所有收藏。可以建立一个“稍后决定”文件夹，30天后再看看哪些内容真的值得留下。向别人发送文件时，只挑选真正相关的内容，并给文件起一个清楚的名字。偶尔删除重复截图和重复备份，也能让未来的你更容易找到重点，减少不必要的存储占用。',
      enGB: 'You do not need to organise everything at once. Create a “Decide Later” folder and review it after 30 days. When sharing, send only the files that are genuinely relevant and give them clear names. Removing duplicate screenshots and backups from time to time will also help your future self find what matters and reduce unnecessary storage.',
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
      zhCN: '你很擅长从自己的收藏中找到需要的东西，但别人未必看得懂你的路线。可以给经常使用的内容补上日期、关键词和来源，再建立一个小小的“方便分享”文件夹。这样既保留了你自由的保存方式，也能减少重复寻找、重复下载和重复发送同一份文件。',
      enGB: 'You may know how to navigate your collection, but other people may not understand your route. Add a date, a few keywords and the original source to the items you use most often, then place useful shared materials in a small “Ready to Share” folder. This keeps your system flexible while reducing repeated searches, downloads and copies.',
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
      zhCN: '给临时保存的内容设置一个简单期限，例如一周或一个月，到期后再决定保留还是删除。清理共享文件、共同照片或团队资料之前，先确认别人是否仍然需要。临时文件及时离开设备和云端，也能避免你的中转空间慢慢变成另一个长期仓库。',
      enGB: 'Give temporary saves a simple time limit, such as one week or one month, and decide later whether they should stay. Before deleting shared files, group photos or project materials, check whether someone else still needs them. Clearing temporary content regularly also prevents a short-term holding space from becoming another permanent archive.',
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
      zhCN: '每次完成一个项目后，可以只留下最终采用的素材、重要过程和原始来源，把临时截图和重复版本清理掉。向别人分享灵感时，补充一句它来自哪里、为什么与你们的任务有关。这样能让你的灵感继续快速流动，同时避免留下大量无法理解的碎片。',
      enGB: 'After finishing a project, keep the materials you actually used, the most important process files and the original sources. Clear temporary screenshots and repeated versions. When sharing inspiration, add a short note explaining where it came from and why it is relevant. This keeps ideas moving without leaving behind a trail of confusing fragments.',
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
      zhCN: '长期保存并不意味着永远不需要检查。可以每年选择一个档案区域，看看其中是否有重复备份、过时版本或已经不适合继续保存的他人信息。为重要档案增加一页简单说明，也能帮助未来的你和可能接手这些内容的人理解它们为什么被留下。',
      enGB: 'Long-term storage does not have to mean never looking again. Once a year, review one part of your archive for duplicate backups, outdated versions or personal information that may no longer be appropriate to keep. A short note explaining what an archive contains and why it matters can also help your future self and anyone who may need to use it.',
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
      zhCN: '你的系统可能很完整，但别人不一定知道该从哪里开始。可以在重要的共享文件夹中加入一份简短说明，写清楚文件用途、命名方式和最新版本。尽量让大家使用同一个主文件或共享链接，而不是各自保存许多副本，这会让协作更清楚，也减少重复存储。',
      enGB: 'Your system may be well organised, but other people may not know where to begin. Add a short guide to important shared folders explaining their purpose, naming rules and current version. Whenever possible, let everyone use one main file or shared link instead of creating many separate copies. This makes collaboration clearer and reduces duplicate storage.',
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
      zhCN: '清理之前，先把个人文件、共同文件和属于他人的内容区分开来。个人内容可以按照自己的规则修剪，但共享资料最好先询问相关的人，并给重要文件留一个短暂的恢复期限。这样可以保持空间整洁，也不会因为追求秩序而误删别人的工作或共同记忆。',
      enGB: 'Before clearing things out, separate personal files, shared files and content that belongs to other people. You can manage your own materials using your preferred rules, but check with others before removing shared work or memories. A short recovery period for important files can keep the space tidy without accidentally deleting something another person still values.',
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
      zhCN: '你的处理速度很快，因此最有用的练习是在转发、覆盖或删除之前停顿几秒。确认接收者、文件权限和版本是否正确，再决定下一步。分享最新文件时尽量使用链接或明确标注版本，及时清理已经被替代的副本，可以让信息流动得快，也不容易给别人造成混乱。',
      enGB: 'Because you handle information quickly, your most useful habit may be a brief pause before forwarding, replacing or deleting a file. Check the recipient, access permissions and version first. Share links or clearly labelled current versions whenever possible, and remove outdated copies once they are no longer needed. Speed works best when everyone can follow the flow.',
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
      zhCN: '你留下的内容不多，所以可以为其中最重要的几件补上日期、人物和保留原因。涉及他人的照片、聊天记录或纪念内容时，也可以想一想对方是否愿意它被长期保存。重要内容保留一份可靠备份通常已经足够，不必在多个设备和平台上留下许多相同副本。',
      enGB: 'Because you keep only a small number of meaningful items, add a date, the people involved and a short reason for keeping the most important ones. When an item includes someone else’s photo, messages or memories, consider whether they would be comfortable with it being kept long term. One reliable backup is often enough; many identical copies are rarely necessary.',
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
      zhCN: '把最常使用的内容集中到一个小型“常用集合”中，并补上简单的名称和来源。这样你仍然可以依靠直觉和记忆寻找内容，但分享给别人时不需要让对方猜测。尽量从这个固定位置分享，而不是每次重新下载或创建副本，也能让你的数字口袋保持轻便。',
      enGB: 'Place the items you use most often in a small “Favourites” collection, with a clear name and a simple source note. You can still rely on memory and intuition, but other people will not have to guess when you share something. Sharing from one consistent place instead of downloading or creating a new copy each time will also keep your digital pockets lighter.',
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
      zhCN: '删除之前，可以多问一个问题：这份内容只属于我，还是别人也可能需要？对于共同项目、家庭照片和重要记录，可以留一个很小的“需要确认”区域，等相关的人看过以后再处理。轻装不等于什么都不留，一份清楚、必要的备份也能保护未来的重要时刻。',
      enGB: 'Before deleting something, ask one more question: does this belong only to me, or might someone else still need it? Keep a small “Check First” space for shared projects, family photos and important records until the relevant people have seen them. Travelling light does not mean keeping nothing; one clear and necessary backup can protect something that matters later.',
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
      zhCN: '收集素材时，顺手记下来源、作者或使用许可，不需要建立复杂系统，一行备注就足够。任务结束后，可以只留下最终成果、真正使用过的素材和必要的来源记录。向别人交付时只发送需要的内容，清理临时下载和重复导出，也能让下一次行动更轻松。',
      enGB: 'When collecting material, record the source, creator or usage permission. This does not need to become a complex system; one short note is enough. After the task is complete, keep the final work, the materials you actually used and the necessary source information. Share only what others need, then clear temporary downloads and repeated exports.',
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
      zhCN: '可以偶尔重新检查你的私人收藏，尤其是涉及他人隐私、旧关系或共同经历的内容。对你来说珍贵，并不一定代表对方仍然愿意它被保留或展示。为真正重要的藏品保留适合的画质和一份可靠备份即可，重复保存许多相同版本通常不会让记忆更加完整。',
      enGB: 'Review your private collection occasionally, especially items connected to another person’s privacy, a past relationship or a shared experience. Something meaningful to you may not always be something the other person wants kept or displayed. For important items, an appropriate-quality copy and one reliable backup are usually enough; repeated versions do not make a memory more complete.',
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
      zhCN: '当你重新使用旧资料时，尽量保留原始来源、作者和共同贡献者的信息。分享整理后的内容时，也可以说明哪些是原始材料，哪些是你后来增加的理解。定期合并重复笔记和旧版本，既能让知识继续生长，也能避免相同内容在不同平台上不断复制。',
      enGB: 'When reusing older material, keep the original source, creator and contributors visible. When sharing your organised version, make it clear what came from the original material and what you added later. Merging duplicate notes and outdated versions from time to time allows knowledge to keep developing without being copied endlessly across different platforms.',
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
      zhCN: '很少使用的内容不一定没有价值，尤其是共同记忆、证明文件和别人仍然需要的资料。清理时可以优先删除重复项和临时版本，而不是立刻删除唯一的原始文件。遇到共享内容时先确认一次，既能保持你的系统简洁，也能避免把重要决定替别人做掉。',
      enGB: 'An item that is rarely used is not always without value, especially when it is a shared memory, an important record or something another person may still need. When clearing space, remove duplicates and temporary versions before deleting the only original. A quick check with others can keep your system simple without making an important decision on their behalf.',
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
      zhCN: '你的系统已经很有选择性，但良好的策展也包括让共同使用者参与。可以定期邀请别人一起检查共享文件：哪些仍然需要、哪个版本是最新的、谁应该拥有访问权限。保持一个清楚的主版本，并移除过时副本，既方便协作，也能避免数字空间在不知不觉中再次变得拥挤。',
      enGB: 'Your system is already selective, but thoughtful curation also includes the people who share it. From time to time, invite others to review which files are still needed, which version is current and who should have access. Keeping one clear main version and removing outdated copies supports better collaboration and prevents shared storage from becoming crowded again.',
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

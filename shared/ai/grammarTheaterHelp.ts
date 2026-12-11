import type { GrammarHelpRequest, GrammarHint } from './contracts.js'

export const grammarCriteria = {
  reference: '参照点',
  sequence: '动作先后',
  form: '时态理由',
  roles: '执行者与承受者',
  scope: '范围与顺序',
  meaning: '比较与待定状态',
  readability: '可读性与改写取舍',
  relation: '逻辑关系',
  sentencePattern: '句型与补语',
  nounPhrase: '名词短语结构',
  comparison: '比较对象与对称',
  participle: '分词的作用',
  voice: '语态与叙述焦点',
  modality: '许可、义务与禁止',
  verbPattern: '动词搭配与含义',
  parallelism: '并列结构',
  agreement: '主谓一致',
  wordOrder: '语序',
} satisfies Record<GrammarHint['criterion'], string>

type Exercise = {
  path: string
  anchors: readonly string[]
  focus: string
  criteria: readonly GrammarHint['criterion'][]
  hint: GrammarHint
}

const rewritePath = '/posts/english/grammar-theater/release-rewrite/'
const rewriteAnchors = ['heading-1', 'heading-4', 'heading-6']
const rewriteCriteria = ['roles', 'scope', 'meaning', 'readability'] as const
const transferAnchors = ['heading-4']
const reductionCriteria = ['roles', 'sequence', 'relation'] as const

export const grammarExercises: Record<GrammarHelpRequest['exercise'], Exercise> = {
  'revise-sentence-pattern': {
    path: '/posts/english/grammar-theater/five-patterns/',
    anchors: ['heading-7'],
    focus: '只评阅「动手改写」的评审记录。核对主语、谓语、宾语与宾语补语，以及 during the meeting 是附加时间信息。用加 be 检验 useful 描述 the draft。',
    criteria: ['sentencePattern'],
    hint: { criterion: 'sentencePattern', text: '把 the draft 和 useful 用 be 连起来试读。这个小句能帮你判断 useful 是第二个宾语，还是在补充说明草稿吗？' },
  },
  'revise-be-participle': {
    path: '/posts/english/grammar-theater/be-empty-verb/',
    anchors: ['heading-6'],
    focus: '只评阅「动手改写」的工作室门的两条记录。日志陈述十点管理员锁门的被动事件，观察陈述中午仍锁着的状态。核对时间和执行者线索，允许用 remained 等手段消除歧义。',
    criteria: ['participle'],
    hint: { criterion: 'participle', text: '分开读两条。哪一句能让人找出锁门的人和时间，哪一句只说明巡查时看到了什么？' },
  },
  'revise-noun-phrase': {
    path: '/posts/english/grammar-theater/noun-phrase-slots/',
    anchors: ['heading-5'],
    focus: '只评阅「动手改写」的器材清单。以 bottles 为复数中心名词，two 表示数量，reusable 和 water 提供修饰信息。理由若混淆用途和数量，只追问 two 数的是哪种物品。',
    criteria: ['nounPhrase'],
    hint: { criterion: 'nounPhrase', text: '清点时数的是哪样东西，你的复数标记有没有加在它的名称上？' },
  },
  'revise-modifier-position': {
    path: '/posts/english/grammar-theater/modifier-position/',
    anchors: ['heading-5'],
    focus: '只评阅「动手改写」的周五发出的通知。on Friday 应限定 Mina 通知 Jo 的时间，Kai 检查链接的具体日期未知。核对过去转述与修饰范围，允许调整位置或拆句。',
    criteria: ['scope'],
    hint: { criterion: 'scope', text: '分别读 told 和 would check。读者最容易把你写的 on Friday 接在哪个动作后面？' },
  },
  'revise-comparison': {
    path: '/posts/english/grammar-theater/comparative-restore/',
    anchors: ['heading-6'],
    focus: '只评阅「动手改写」的两台电脑的续航。两边应比较各自的 battery life，核对 than 后省略或替代成分能否还原。允许重复名词、替代词或其他语义对称的写法。',
    criteria: ['comparison'],
    hint: { criterion: 'comparison', text: '把 than 后面补成一个完整的分句。补出来的主语和左边的 battery life 是同一种东西吗？' },
  },
  'tense-reference': {
    path: '/posts/english/grammar-theater/tense-reference/',
    anchors: ['heading-6'],
    focus: '读者在解释交接快照所用时态。核对参照点、动作先后和所选形式的理由。适合用读者所选截止点会把哪些重启算进去来追问。',
    criteria: ['reference', 'sequence', 'form'],
    hint: { criterion: 'reference', text: '如果 16:30 又重启了一次，你会把它算进快照吗？先用这个问题找出计数应该停在哪里。' },
  },
  'revise-participle': {
    path: '/posts/english/grammar-theater/participle-roles/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的窗台标签。练习要求用分词修饰 labels，并辨认 lists 是主句谓语。区分颜色还在褪去与已经褪色的状态，不把过去分词直接等同于被动。',
    criteria: ['participle'],
    hint: { criterion: 'participle', text: '把标签的状态展开成一个小句。按你的写法，这些标签还在褪色，还是已经褪色？' },
  },
  'revise-voice': {
    path: '/posts/english/grammar-theater/active-passive-voice/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的扫描进度。从追踪扫描器改为追踪八份表单。保留全部完成的状态，扫描器可作为可选信息，允许语义准确的其他表达。',
    criteria: ['voice', 'sequence'],
    hint: { criterion: 'sequence', text: '假设同事现在要取走这八份表单。你的句子让人读出可以取走，还是仍需等待？' },
  },
  'revise-modality': {
    path: '/posts/english/grammar-theater/modal-verbs/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的上传规则。日志允许上传也可以不上传，未审核截图不允许上传。要区分可选和禁止，可以追问读者主动上传日志或未审核截图会不会违规。',
    criteria: ['modality'],
    hint: { criterion: 'modality', text: '设想有人省略了日志，却上传了一张未审核的截图。照你的说明，他在哪一步违反了规则？' },
  },
  'revise-counterfactual': {
    path: '/posts/english/grammar-theater/conditional-mood/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的离线副本。昨天没有保存是过去反事实，现在能查看是由该假设产生的当前结果。追问结果的时间时，聚焦假设成立会怎样，避免改问现实中现在是否能查看。',
    criteria: ['sequence', 'relation'],
    hint: { criterion: 'sequence', text: '分别给条件和结果标上「昨天」与「现在」。你的结果分句能让读者想到现在还能查看原稿吗？' },
  },
  'revise-verb-pattern': {
    path: '/posts/english/grammar-theater/gerund-infinitive/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的暂停整理照片。核对文件名是暂停整理的目的。若理由误解了 stop 后的搭配，只追问读者会把哪项活动理解为停掉了。',
    criteria: ['verbPattern'],
    hint: { criterion: 'verbPattern', text: '先问团队停下的是哪件事，再问停下来想做哪件事。你的写法把「核对文件名」放进了哪一类？' },
  },
  'revise-parallelism': {
    path: '/posts/english/grammar-theater/parallel-coordination/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的功能说明。两端各是动词短语，共享 The tool can，分别表达检查链接和调整截图尺寸。',
    criteria: ['parallelism'],
    hint: { criterion: 'parallelism', text: '把 both 和 and 后面的内容分别接到 The tool can 后面。两边各有一个完整的动作吗？' },
  },
  'revise-agreement': {
    path: '/posts/english/grammar-theater/subject-verb-agreement/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的交接清单。中心词是 set，of instructions 交代套内是什么。若读者只按 instructions 的单复数选动词，可以只追问划掉 of 短语以后还剩哪个中心词。',
    criteria: ['agreement'],
    hint: { criterion: 'agreement', text: '暂时划掉 of instructions，再读一遍。现在你能看出谓语是跟哪个词搭配的吗？' },
  },
  'revise-embedded-question': {
    path: '/posts/english/grammar-theater/noun-clauses/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的结束时间。when 引导的间接疑问作 confirm 的内容，核对陈述语序及仍待确认的是结束时间。',
    criteria: ['wordOrder'],
    hint: { criterion: 'wordOrder', text: '先圈出 when 后面表示「导出」的主语。这个问题放进 confirm 后，还需要把 does 放在主语前吗？' },
  },
  'revise-adverb-clause': {
    path: '/posts/english/grammar-theater/adverb-clauses/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的备用评审材料。链接打不开是分享 PDF 的必要条件，链接可能正常。核对连接词和条件方向，不把状态写成既成事实。',
    criteria: ['relation'],
    hint: { criterion: 'relation', text: '如果预览链接可以打开，照你的句子，团队还会分享 PDF 吗？' },
  },
  'revise-relative-clause': {
    path: '/posts/english/grammar-theater/relative-clauses/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的发布截图。关系从句须圈出显示新版菜单的唯一截图，核对先行词、主语缺口和逗号的影响。',
    criteria: ['scope'],
    hint: { criterion: 'scope', text: '试着根据你的从句在三张截图里选一选。读者能只选到第二张吗？' },
  },
  'revise-inversion': {
    path: '/posts/english/grammar-theater/inversion/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的发布时点。only after 限制时间，时间从句保留陈述语序，主句的助动词置于主语之前。',
    criteria: ['wordOrder'],
    hint: { criterion: 'wordOrder', text: '划开 Only after 带领的时间从句和「我们可以分享」的主句，哪一处才需要倒装？' },
  },
  'reduce-clause': {
    path: '/posts/english/grammar-theater/clause-reduction/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的归档记录。检查 Jo 与 Kai 的动作归属，以及中午和当天下午的顺序。省略主语后出现歧义时，追问按读者写法会把动作归给谁，把原句里的正确名字留给读者恢复。',
    criteria: reductionCriteria,
    hint: { criterion: 'roles', text: '分别找出 checked 和 archived 的主语。读者能从你的改写看出这两项操作分别由谁完成吗？' },
  },
  'reduce-relative': {
    path: '/posts/english/grammar-theater/reduced-relatives/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的待上传照片。核对照片是挑选的承受方，编辑是挑选者，before noon 限定挑选的时间，缩短后仍圈出同一组照片。追问 before noon 修饰哪个动作时选 sequence，追问谁挑选照片时选 roles。',
    criteria: reductionCriteria,
    hint: { criterion: 'sequence', text: '读者会把 before noon 理解成挑选的时间，还是上传的时间？看看时间短语离哪个动作更近。' },
  },
  'reduce-noun': {
    path: '/posts/english/grammar-theater/reduced-noun-clauses/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的预览检查。核对 Mina 正在考虑，可能重跑检查的是 Jo，是否重跑仍未决定。若追问省略主语后读者会把重跑归给谁，选择 roles，只问执行者这一点。',
    criteria: reductionCriteria,
    hint: { criterion: 'roles', text: '把「是否重跑」展开成有主语的小句。你的改写会让读者以为这个动作由谁来做？' },
  },
  'reduce-adverb': {
    path: '/posts/english/grammar-theater/reduced-adverb-clauses/',
    anchors: transferAnchors,
    focus: '只评阅「动手改写」的预览提示。核对预览是被刷新的对象，以及未刷新时会继续显示旧摘要的条件关系。可追问未刷新时读者的句子会怎样解读。',
    criteria: reductionCriteria,
    hint: { criterion: 'relation', text: '设想预览一直没刷新。照你的写法，读者还能推断出它会继续显示旧摘要吗？' },
  },
  'rewrite-handoff': {
    path: rewritePath,
    anchors: rewriteAnchors,
    focus: '只按团队交接的任务评阅。接手同事需要辨认更新配置和重跑检查的两个小组。',
    criteria: rewriteCriteria,
    hint: { criterion: 'roles', text: '圈出你写的「更新配置」和「重跑检查」。接手同事能从两个动作各自的主语认出是哪个小组做的吗？' },
  },
  'rewrite-release': {
    path: rewritePath,
    anchors: rewriteAnchors,
    focus: '只按读者公告的任务评阅。公告可省去读者无需知道的更新者，但应保留事件及范围。',
    criteria: rewriteCriteria,
    hint: { criterion: 'scope', text: '如果有人只读你写的重跑那一句，能从哪个词看出重跑的是中午前失败的那组检查？' },
  },
}

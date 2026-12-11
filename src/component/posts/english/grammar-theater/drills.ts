export interface JudgeItem {
  sentence: string
  note?: string
  options: readonly { value: string; label: string }[]
  answer: string
  explanation: string
}

// 例句自写，练习根据语境判断分词的作用。
export const participleJudgeItems: readonly JudgeItem[] = [
  {
    sentence: 'The instructions are very confusing.',
    options: [{ value: 'adjective', label: '形容词补语' }, { value: 'progressive', label: '进行结构' }],
    answer: 'adjective',
    explanation: 'very confusing 描述说明难懂。程度词 very 与 confusing 搭配，支持形容词的读法。',
  },
  {
    sentence: 'The report was updated at noon by the editor.',
    options: [{ value: 'adjective', label: '状态' }, { value: 'verb', label: '被动事件' }],
    answer: 'verb',
    explanation: 'by the editor 指明执行者。把执行者放到主语位置，就能得到 The editor updated the report at noon.',
  },
  {
    sentence: 'The file is gone.',
    options: [{ value: 'passive', label: '被动事件' }, { value: 'complete', label: '结果状态' }],
    answer: 'complete',
    explanation: 'go 在这里表示离开或消失，没有动作承受者。gone 描述文件不见了的结果。',
  },
  {
    sentence: 'The fan is cooling the room.',
    options: [{ value: 'progressive', label: '进行结构' }, { value: 'adjective', label: '形容词补语' }],
    answer: 'progressive',
    explanation: 'cooling the room 还包含动词 cool 的宾语 the room。is cooling 叙述风扇目前正在做的事。',
  },
  {
    sentence: 'The window was locked.',
    note: '目前只看到这一句',
    options: [{ value: 'state', label: '肯定是状态' }, { value: 'event', label: '肯定是动作' }, { value: 'context', label: '需要上下文' }],
    answer: 'context',
    explanation: '说到场时看见什么，可以是「窗户是锁着的」。写操作日志，可以是在记录有人把窗锁了。',
  },
]

// 选题参考旋元佑《进阶文法》第三章「代名词」，含原书和自写例句。
export const pronounJudgeItems: readonly JudgeItem[] = [
  {
    sentence: 'People often think that our difficulties are unique.',
    options: [{ value: 'ok', label: '人称一致' }, { value: 'bad', label: '人称不一致' }],
    answer: 'bad',
    explanation: '先行词 people 是第三人称，our 是第一人称。改为 their difficulties，或把主词改为 We，两种改法都一致。',
  },
  {
    sentence: 'The team collected three logs and attached it to the report.',
    options: [{ value: 'ok', label: '单复数一致' }, { value: 'bad', label: '单复数不一致' }],
    answer: 'bad',
    explanation: '要指收集到的三份日志，用复数 them。也可以写全 attached all three logs to the report。',
  },
  {
    sentence: 'When tourists first arrived in this new resort, the locals thought they were very lucky people.',
    options: [{ value: 'clear', label: '指代清楚' }, { value: 'ambiguous', label: '模棱两可' }],
    answer: 'ambiguous',
    explanation: 'they 有两个都讲得通的先行词：tourists 与 the locals。一个代名词只能有一个合理先行词；这里应改用 these outsiders 或 themselves 把意思说死。',
  },
  {
    sentence: 'The app lets users do it offline, but few users edit their notes offline.',
    options: [{ value: 'ok', label: 'it 有明确的名词短语先行词' }, { value: 'bad', label: 'it 指的是一个动作' }],
    answer: 'bad',
    explanation: '这里指的是 edit their notes 这个动作。为了让读者一开始就知道在讲什么，可以写 The app lets users edit their notes offline, but few do so.',
  },
]

// 例句照抄旋元佑《进阶文法》第七章「空间介系词」（codeyu 社区数字化版）。
export const spaceJudgeItems: readonly JudgeItem[] = [
  {
    sentence: 'We\'ll go our separate ways, and meet ___ my office at three.',
    options: [{ value: 'at', label: 'at' }, { value: 'in', label: 'in' }],
    answer: 'at',
    explanation: '约碰面地点，是把办公室视为路线上的一个「点」，用 at。同一个办公室，说「里头很安静」时视为立体，才用 in。',
  },
  {
    sentence: 'I think I\'ll walk; there are too many cars ___ the street.',
    options: [{ value: 'in', label: 'in' }, { value: 'on', label: 'on' }],
    answer: 'in',
    explanation: '说「街上车太多」是把街道视为一个立体空间，用 in。把街道视为一条线（街上有三家书店）时才用 on / along。',
  },
  {
    sentence: 'The bus will stop ___ the dock to pick up passengers.',
    options: [{ value: 'at', label: 'at' }, { value: 'on', label: 'on' }],
    answer: 'at',
    explanation: '在巴士行驶路线上，码头是一个要停的「点」，用 at。',
  },
  {
    sentence: 'There are many beautiful villas ___ the beach.',
    options: [{ value: 'along', label: 'along' }, { value: 'in', label: 'in' }],
    answer: 'along',
    explanation: '海滩视为海与陆地交界的一条「线」，用 along 或 on。',
  },
]

// 选题参考旋元佑《进阶文法》第六章「比较句法」，含原书和自写例句。
export const symmetryJudgeItems: readonly JudgeItem[] = [
  {
    sentence: 'My car is bigger than you.',
    options: [{ value: 'ok', label: '对称' }, { value: 'bad', label: '不对称' }],
    answer: 'bad',
    explanation: '比较的是「我的车」和「你的人」，对象不对称。改为 than yours（= your car）。',
  },
  {
    sentence: 'Lamps with metal shades are heavier than those with paper shades.',
    options: [{ value: 'ok', label: '对称' }, { value: 'bad', label: '不对称' }],
    answer: 'ok',
    explanation: 'those with paper shades 指带纸灯罩的灯。两边比较的是两组灯的重量，those 省去重复的 lamps。',
  },
  {
    sentence: 'Prices at the corner shop are much lower than the weekend market.',
    options: [{ value: 'ok', label: '对称' }, { value: 'bad', label: '不对称' }],
    answer: 'bad',
    explanation: '句子把「价钱」和「集市」放到了比较两端。可写 than those at the weekend market，也可简写为 than at the weekend market。',
  },
  {
    sentence: 'John is the shorter of the twins.',
    options: [{ value: 'keep', label: 'the 正确' }, { value: 'drop', label: '比较级不该加 the' }],
    answer: 'keep',
    explanation: '加不加 the 看指示性：在双胞胎之中指出「比较矮的那个」，有明确指示功能，所以用 the。死背「最高级加 the、比较级不加」会判错。',
  },
  {
    sentence: 'The library is busiest in summer.',
    options: [{ value: 'no', label: '不必加 the' }, { value: 'must', label: '最高级必须加 the' }],
    answer: 'no',
    explanation: 'busiest 描述图书馆什么时候最忙。这个最高级在补语位置，可以省去 the。',
  },
]
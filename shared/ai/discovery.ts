import { activities, verifications } from './activities.js'

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().trim().replace(/[。!?.]+$/, '').replace(/^(?:请(?!问))?(?:帮我|给我)?/, '')
}

// Only unwrap a complete request for a list. Preserve spaces within the search terms.
export function requestedTopic(query: string) {
  const text = normalize(query)
  const match = /^(?:我想|我要)?(?:找(?:一篇|几篇|找)?|搜索|查找|打开|只看|只要|有哪些|有没有|有关于)(?:站内|博客里)?(?:关于)?\s*(.{1,80}?)(?:相关)?的?(?:文章|笔记|原文)$/.exec(text)
  const topicFirst = /^([a-z][a-z0-9]{1,39}|[\p{Script=Han}]{2,16}?)\s*(?:有哪些(?:相关)?的?(?:文章|笔记|原文)|(?:相关)?(?:文章|笔记|原文)有哪些)$/u.exec(text)
  const term = (match?.[1] ?? topicFirst?.[1])?.replace(/[《》]/g, '').trim()
  if (term && !/不要|不用|别给|不想|为什么|怎么|解释|顺便|讲讲|[?!,。]/.test(term)) return term
}

export function explainedTopic(query: string) {
  const parts = normalize(query).split(/[?,。!]\s*|(?:并且|顺便|同时)/)
  if (parts.length > 1 && parts.slice(1).some(p => /解释|讲|原理|说明|分析|为什么/.test(p))) return requestedTopic(parts[0] ?? '')
}

export function ragOverview(query: string) {
  // Only strip conversational framing when the entire remaining question is a definition.
  const q = normalize(query).replace(/[\s,。]/g, '')
    .replace(/^(?:我)?(?:从来)?(?:刚接触|零基础|没基础|没学过|没接触过|完全不懂|不太懂|新手|小白|外行)/, '')
    .replace(/^(?:请问|想问下|想问一下|我想知道|我想了解|能不能|能否|可不可以|可以|能)/, '')
    .replace(/^(?:用)?(?:大白话|白话|通俗点|简单点|简单|通俗易懂的语言)/, '')
    .replace(/^(?:帮我|给我)?(?:说说|解释|讲讲|讲|介绍|说)(?:一下|下)?/, '')
    .replace(/[啊呀呢吗嘛呗]+$/, '')
  return /^(?:想了解|什么是|啥是|啥叫|什么叫)?rag(?:到底)?(?:是?(?:什么|啥|干嘛|干什么|做什么)(?:意思|用的|的)?|的?(?:概念|原理|入门|简介))?$/.test(q)
}

export function directoryTerm(query: string) {
  return ragOverview(query) ? 'rag' : requestedTopic(query) ?? explainedTopic(query) ?? query
}

export const recoveryLabels = {
  coach: '模拟一次断线', code: '看恢复代码', explain: '先解释原理',
} as const

// "模拟面试" names a product scenario. It is not by itself a request to run a simulation.
export function recoveryGoal(query: string): keyof typeof recoveryLabels | 'choose' | undefined {
  const q = normalize(query).replace(/\s+/g, '')
  if (!/面试|loadsession/.test(q) && !(/sdk/.test(q) && /会话|消息|取回历史|回执/.test(q))) return
  if (!/断线|断流|断网|断开|掉线|回执丢|丢了回执|会话恢复|恢复会话|刷新|网络中断|面试中断|(?:面试|中途|一半)(?:突然)?断了|取回历史/.test(q)) return
  if (/耳机|蓝牙|路由器|视频会议|电话面试|重做|重新生成|regenerate|线上|未公开|账单/.test(q)) return
  const intent = q.replace(/(?:不要|不用|不想|别)(?:看|去|讲|玩)?(?:sdk)?(?:教程|模拟|代码|源码|原理|演示)/g, '')
  if (/loadsession|代码|源码|实现|教程|文章/.test(intent)) return 'code'
  if (/玩|体验|试试|试一|亲自|动手|演示|模拟(?:一下|一次)?(?:断|掉)|复现/.test(intent)) return 'coach'
  if (/为什么|为啥|讲解|原理|怎么回事|解释|原因/.test(intent)) return 'explain'
  if (/sdk/.test(intent)) return 'code'
  if (/面试(?:教练|助手)/.test(q)) return 'coach'
  return 'choose'
}

export function comparesSiteRetrieval(query: string) {
  const q = normalize(query).replace(/\s+/g, '')
  const site = /阿橘|本站|这个博客|站内|你自己|你平时|你(?:帮我|在站里)?(?:搜|找|查)文章|博客里/.test(q)
  const lesson = /教程|教学项目|(?:教|讲|演示|课里).{0,8}rag|rag.{0,6}(?:课里|示例)/.test(q)
  return site && lesson && /检索|找文章|查找|搜索|搜文章|查文章|向量库|向量数据库/.test(q)
    && /分别|各自|不同|区别|差异|比较|对比|一样|相同|同一|一套|一回事|和|与|跟|vs/.test(q)
}

const likes = activities.find(item => item.id === 'likes')!
export const situations = {
  restore: { path: '/posts/ai/llm-sse-to-ai-sdk/', anchor: 'sdk-load',
    hint: '看 loadSession 怎样取回已保存的消息。展开「刷新能找回没有回执的回答吗？」核对两种情况。' },
  shared: { path: likes.path, anchor: likes.sections[0],
    hint: '两个数字一起涨，先查两个按钮是否共用 count。在点赞示例里选「共用一个」，再换成「各自保存」点一次。' },
  wrong: { path: verifications.album.path, anchor: verifications.album.anchor,
    hint: '只有另一只涨，可能是回复时 current 已经换了。给阿橘点赞，翻到芝麻再让服务器回复。换成「点击时记住」重试。' },
  cancel: { path: verifications.timeout.path, anchor: verifications.timeout.anchor,
    hint: '这里的探针收到取消信号也会报 TOOL_TIMEOUT。切换「100 ms 用户取消」，看外层任务还能不能继续。' },
  encode: { path: verifications.library.path, anchor: 'rag-encode',
    hint: '维度相同也可能用着两套坐标。看「周日」和「星期天」的例子，换模型后还要重新编码已有文档。' },
}

export const clarifyLikes = '两个都加一，还是只加到了另一只？'

function likeEffect(q: string) {
  const both = /一起|同时|同步|共用|共享|一块|都(?:会|跟着|在|多|涨|加|变|动|增)|一同/.test(q)
  const wrong = /(?:只有|只给|只加|只涨|仅|光|就).{0,4}(?:另|芝麻|阿橘|后者|那只)|没(?:动|加|涨|变)|加错|跑到|算到|记到|翻页|划到|滑到|切到|换了|current/.test(q)
  if (both !== wrong) return both ? 'shared' : 'wrong'
}

export function clarifiedLike(query: string) {
  const q = normalize(query).replace(/\s+/g, '')
  if (q.length <= 16 && /加|涨|变|多|动|同步/.test(q)) return likeEffect(q)
}

// A topic alone is insufficient. Look for the observed effect or the intended experiment.
export function situation(query: string) {
  const q = normalize(query).replace(/\s+/g, '')
  if (/不要|别给|不用|不想|不需要|只用文字|只要文字|只用纯文字|只要纯文字/.test(q)) return
  const goal = recoveryGoal(q)
  if (goal) return goal === 'coach' ? 'coach' : 'restore'
  if (/^(?:为什么|怎么)?(?:我)?点(?:了)?一(?:下|次)(?:,)?两(?:边|只|个)(?:都|一起)(?:涨|加一|变)(?:了)?$/.test(q)) return 'shared'
  if (/^(?:点赞错了|赞加错了|点赞出错了)$/.test(q)) return 'clarify'
  if (/^(?:为什么|怎么)?(?:另一只|另一个|另一边)(?:也|跟着)(?:变|涨|多|动)(?:了|了一个)?(?:呢|呀|啊)?$/.test(q)) return 'clarify'
  if (/点赞|点.{0,6}赞|赞数|阿橘.*芝麻|芝麻.*阿橘|两(?:个|只).{0,5}计数器/.test(q)
    && /按钮|阿橘|芝麻|猫|另一个|另一只|两(?:个|只|边)|计数器/.test(q)) {
    const effect = likeEffect(q)
    if (effect) return effect
    if (/另一只|另一个|另一边|那一只|两只猫/.test(q) && /变|涨|多|加|动/.test(q)) return 'clarify'
  }
  if (/工具|agent|tool_timeout/.test(q) && /超时|tool_timeout/.test(q)
    && /取消|cancelled|叫停|停止|终止|打断|中止/.test(q)) return 'cancel'
  if (/embedding|向量|编码模型/.test(q) && /同一|相同|一致|不同|共用|换|两套|一样|各(?:自)?用|分别|分开|混用|混着用|沿用|各选|两个模型/.test(q)
    && /检索|提问|问题|查询|入库|文档|资料/.test(q)) return 'encode'
}

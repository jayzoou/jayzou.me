import type { SiteInput } from '../../shared/ai/siteTool.js'
import { site, siteIds, type SiteId } from '../../shared/explore/site.js'

function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, '').replace(/[?？。！!]+$/, '')
}

export function siteMatches(query: string): SiteId[] {
  const text = normalize(query)
  const exact = siteIds.find(id => normalize(site[id].question) === text)
  if (exact) return [exact]
  const self = /本站|这个站|这里的|你的站|(?:你们?的?|这(?:个)?|该)(?:网站|博客|站点|网页|页面|首页|助手)|你这个|这个输入框|首页的?输入框/.test(text)
  const implementation = /实现|怎么|如何|为什么|为啥|架构|技术栈|原理|源码|源代码|什么做|什么写|什么技术|什么框架|哪些技术|拆开|拆解|逐字|盯着我/.test(text)
  if (!implementation || /推荐.*文章|找.*文章看/.test(text)) return []
  const matches = siteIds.filter(id => id !== 'overview' &&
    site[id].terms.some(term => text.includes(normalize(term))))
  if (!self && !/技能图谱|盯着我|交互小猫|这只猫|逐字出现|切换文章|拆开这个网站/.test(text)) return []
  if (matches.length) return matches.slice(0, 3)
  return self ? ['overview'] : []
}

export function siteIntent(query: string, previous?: SiteId): SiteInput | undefined {
  const text = normalize(query)
  if (/不要|不用|别打开|只需解释|只讲|只解释|推荐.*文章|找.*文章看/.test(text)) return
  const guide = /导览|带我(?:逛|探索|了解)|游览|带我看.{0,8}分钟/.test(text)
  const related = /相关主题|推荐相关|类似的实验|还能探索|接着看什么/.test(text)
  const exact = siteMatches(query)[0]
  const candidates = siteIds.filter(id => id !== 'overview' &&
    site[id].terms.some(term => text.includes(normalize(term))))
  const target = candidates.find(id => id !== 'stream') ?? candidates[0]
  if (guide && /导览|本站|网站|博客|分钟|工程|实验|图谱|小猫|助手|前端/.test(text)) {
    return { topic: target ?? (/ai工程/.test(text) ? 'stream' : 'overview'), action: 'guide' }
  }
  const subject = target ?? previous
  if (subject && /定位|在哪|找到原件|观察原件/.test(text)) return { topic: subject, action: 'locate' }
  if (related && subject) return { topic: subject, action: 'related' }
  if (target && /打开|定位|带我去|看看|进入|拆解|拆开|实验/.test(text)) {
    return { topic: target, action: 'open' }
  }
  if (previous && /^(?:请|帮我)?(?:打开|进入|拆解)(?:它|这个|刚才的)(?:实验|组件)?$/.test(text)) {
    return { topic: previous, action: 'open' }
  }
  if (exact) return { topic: exact, action: related ? 'related' : 'open' }
}

export function siteContext(query: string) {
  const ids = siteMatches(query)
  if (!ids.length) return ''
  const facts = ids.map(id => {
    const { title, explanation, tryIt, files, target, related } = site[id]
    return { id, title, explanation, tryIt, files, target, related: related.map(key => site[key].title) }
  })
  return '本站实现目录（优先于文章中的通用示例）：' + JSON.stringify(facts) +
    '\n只解释已列出的实现和操作入口。knowledge 仅可讲解，不能直接打开实验。文件名仅供定位，不能读取文件、编造仓库地址、链接或声称已经操作页面。'
}

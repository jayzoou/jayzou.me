import { situation } from '../../shared/ai/discovery.js'
import { verifications, type Verification } from '../../shared/ai/activities.js'
import type { Knowledge, Source, VerificationRef } from '../../shared/ai/contracts.js'
import { textOnly, type Reading } from './chatReference.js'
import { articleSource, versionedSource } from './knowledge.js'

// Match the current question, never the generated prose, historical messages or a model URL.
export function verificationIntent(question: string, selected?: Source) {
  const q = question.normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/[。!?.]+$/, '')
  if (textOnly(q) || /(?:不要|不用|别|不想|不需要).{0,6}(?:实验|验证|演示)|推荐.*(?:文章|教程)/.test(q)) return
  const action = q.replace(/^(?:请)?(?:帮我|给我)?(?:打开|进入|带我去|带我验证|我想试试)/, '')
  if (action !== q) {
    if (/^(?:点赞|闭包)?(?:共享计数器?|点赞计数器)(?:实验|演示)$/.test(action))
      return { target: verifications.counter, direct: true }
    if (/^(?:异步)?相册(?:点赞|回包)?(?:实验|演示)$/.test(action))
      return { target: verifications.album, direct: true }
    if (/^(?:rag)?(?:图书馆(?:引用)?|(?:核对)?引用(?:编号|错位|核对)?|编号(?:错位|校验)?)(?:的)?(?:实验|演示)$/.test(action))
      return { target: verifications.library, direct: true }
    if (/^(?:agent)?(?:工具)?(?:超时(?:和取消|与取消)?|用户取消|取消和超时)(?:的)?(?:实验|探针|演示)$/.test(action))
      return { target: verifications.timeout, direct: true }
  }
  if (/^(?:打开|进入|带我去)(?:引用|编号|原文|出处)/.test(q)) return
  const citation = /引用(?!类型|传递|计数|地址|对象|变量)|\[1\]|错引|(?:^|rag|来源|证据)编号/.test(q)
  const checking = citation && /点开|打开|支持|核对|错位|错引|对不上|验证|有效|依据|证明/.test(q)
  const timeout = situation(question) === 'cancel' || /tool_timeout|(?:工具|agent).{0,12}超时|超时.{0,8}(?:用户)?取消|取消.{0,8}超时/.test(q)
    && /取消|cancelled|继续|停止|重试|终止|区别|为什么|如何处理/.test(q)
  if (checking && timeout) return
  if (timeout) return { target: verifications.timeout, direct: false }
  if (checking) return { target: verifications.library, direct: false }
  // Deictic follow-ups need a matching, server-resolved excerpt, not just an article path.
  if (!selected || !/^(?:那|这次|这里|这样|这段|这个例子)?(?:还|到底)?(?:漏查|漏掉|没查|少查|要查|要看|要核对|缺少|差|怎么验证|怎么核对|为什么还不够|哪里错|带我验证)了?(?:什么|一下)?[呢吗]?$/.test(q)) return
  if (/引用编号|编号.*(?:有效|打开|存在|点开)|\[1\].*(?:原文|资料)/.test(selected.excerpt))
    return { target: verifications.library, direct: false }
  if (/TOOL_TIMEOUT|(?:用户取消|工具超时)/.test(selected.excerpt))
    return { target: verifications.timeout, direct: false }
}

export function verificationRef({ id, revision }: Verification, version: string): VerificationRef {
  return { id, revision, version }
}

// Only a published section may supply the source for a standalone verification.
export function verificationReading(knowledge: Knowledge, target: Verification): Reading | undefined {
  const article = knowledge.articles.find(a => a.path === target.path)
  const section = article?.sections.find(s => s.anchor === target.anchor)
  if (!article || !section) return
  const sections = [section]
  if ('related' in target) {
    const related = article.sections.find(s => s.anchor === target.related)
    if (related) sections.push(related)
  }
  return { sources: sections.map(s => versionedSource(knowledge, articleSource(article, s))),
    verification: verificationRef(target, knowledge.version), continued: false, comparison: false }
}

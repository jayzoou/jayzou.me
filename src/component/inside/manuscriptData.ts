import { questions } from './evidence'

const chapter = questions[1]
export const original = { title: chapter.heading, body: chapter.quote, revision: 0 }
export type Manuscript = typeof original
export const edited = (draft: Manuscript) => draft.title !== original.title || draft.body !== original.body

export const presets = [
  original,
  { title: '今天谁更受欢迎？', body: '阿橘和芝麻各有一个点赞按钮。' },
  { title: '两只猫的鱼干罐', body: '每点一次，就给选中的猫加一条鱼干。' },
]

function escapeText(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function htmlFor({ title, body }: Manuscript) {
  return '<h3>' + escapeText(title) + '</h3>\n<p>' + escapeText(body) + '</p>\n<pre>function createCounter()…</pre>\n<button>阿橘 0</button>\n<button>芝麻 0</button>'
}

export function sampleQuestion(draft: Manuscript) {
  return edited(draft) ? {
    text: '我的原稿写了什么？', short: '写了什么', hint: '《' + draft.title + '》里写着“' + draft.body + '”',
  } : { ...chapter, short: '如何计数' }
}

export function streamParts(text: string) {
  // Group the simulated events for reading. Keep identifiers intact.
  return text.match(/[A-Za-z]+(?:\(\))?[，。]?|[^A-Za-z，。]{1,5}[，。]?|[，。]/gu) ?? [text]
}

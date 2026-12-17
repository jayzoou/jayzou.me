// Chapter ids double as the stable keys used by existing local study plans.
export const jsChapters = [
  { slug: 'type', title: '值与类型', id: 1, sections: [1] },
  { slug: 'scope', title: '作用域', id: 2, sections: [2, 17] },
  { slug: 'closure', title: '闭包', id: 3, sections: [3, 9, 15, 12] },
  { slug: 'this', title: 'this', id: 4, sections: [4, 19] },
  { slug: 'prototype', title: '原型', id: 5, sections: [5, 18, 10] },
  { slug: 'promise', title: 'Promise', id: 6, sections: [6, 16, 11, 13] },
  { slug: 'event_loop', title: '事件循环', id: 7, sections: [7, 8, 14] },
]
export const jsPath = '/posts/js_core'

export const designChapters = [
  { slug: 'adapter', title: '适配器模式', id: 8, sections: [1, 8] },
  { slug: 'proxy', title: '代理模式', id: 9, sections: [9] },
  { slug: 'strategy', title: '策略模式', id: 10, sections: [2, 10] },
  { slug: 'decorator', title: '装饰器模式', id: 12, sections: [12] },
  { slug: 'factory', title: '工厂模式', id: 13, sections: [3, 13] },
  { slug: 'singleton', title: '单例模式', id: 14, sections: [14] },
  { slug: 'observer', title: '发布订阅模式', id: 11, sections: [4, 11] },
  { slug: 'iterator', title: '迭代器模式', id: 15, sections: [15] },
]

export const chapterSets = [
  { path: jsPath, chapters: jsChapters },
  { path: '/posts/design_patterns', chapters: designChapters },
]

export function studyChapter(key: string) {
  const parent = chapterSets.find(group => key.startsWith(group.path + '/'))
  return parent?.chapters.find(ch => key === parent.path + '/' + ch.slug)
}

export function chapterAt(anchor: string, chapters = jsChapters) {
  return chapters.find(ch => ch.sections.some(n => anchor === 'heading-' + n))
}

export function studyPath(key: string) {
  return studyChapter(key) ? key.slice(0, key.lastIndexOf('/')) : key
}

export function studyKeyFor(path: string, anchor?: string) {
  const base = path.replace(/\/$/, '')
  const group = chapterSets.find(group => group.path === base)
  const chapter = group && anchor && chapterAt(anchor, group.chapters)
  return chapter ? base + '/' + chapter.slug : base
}

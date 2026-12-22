// Keep URL generation shared between the application and content validation.
export const articlesPath = '/posts/'
export const articleListPath = articlesPath + '?view=list'
export const feedPath = '/rss.xml'
export const showsArticleList = (params: URLSearchParams) =>
  params.get('view') === 'list' || !!params.get('q') || !!params.get('category')
export const articlePointId = (path: string) => normalizeRoute(path).slice(articlesPath.length)
export const seriesPath = (category: string, id: string) =>
  articlesPath + '?category=' + encodeURIComponent(category) + '#series-' + id
export const timelinePath = '/activity/'
export const timelineEntryId = (path: string) => 'entry-' + normalizeRoute(path).slice(1).replace(/\//g, '-')
export const askPath = '/ask/'
export const skillsPath = '/skills/'

export function pagePathToRoute(filename: string): string {
  return '/' + filename
    .replace(/^\.\.\/pages\//, '')
    .replace(/^\/?pages\//, '')
    .replace(/\.mdx$/, '')
    .replace(/(^|\/)Index$/, '$1')
}

export function normalizeRoute(pathname: string): string {
  let decoded = pathname
  try { decoded = decodeURIComponent(pathname) } catch { /* Malformed escapes stay literal. */ }
  return decoded.replace(/\/+$/, '') || '/'
}

// Keep URL generation shared between the application and content validation.
export const articlesPath = '/posts/'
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

export function learnOrigin(hostname: string, configured?: string) {
  if (!configured && (hostname === 'www.jayzou.me' || hostname === 'jayzou.me')) {
    return 'https://learn.jayzou.me'
  }
  const local = hostname === 'localhost' || hostname === '127.0.0.1'
  if (configured && /^https:\/\/[\w.-]+(:\d+)?\/?$/.test(configured)) {
    try {
      const url = new URL(configured)
      // URL normalizes numeric loopback aliases before this check.
      if (local || !/(^|\.)localhost\.?$|^(127\.|0\.)/.test(url.hostname)) return url.origin
    } catch {
      // Ignore malformed origins, including ports outside the allowed range.
    }
  }
  return local ? 'http://127.0.0.1:5190' : ''
}

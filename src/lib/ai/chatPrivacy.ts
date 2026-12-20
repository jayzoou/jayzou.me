export const chatStorageKey = 'jay-ai-chat-v1'
const privacyKey = 'jay-ai-private'
let privateMode: boolean | undefined

export function isPrivateChat() {
  if (privateMode !== undefined) return privateMode
  try { return sessionStorage.getItem(privacyKey) === '1' } catch { return true }
}

export function setPrivateChat(enabled: boolean) {
  // Block all writers immediately. Only resume after the privacy flag is cleared.
  if (enabled) privateMode = true
  try {
    if (enabled) {
      sessionStorage.removeItem(chatStorageKey)
      sessionStorage.setItem(privacyKey, '1')
    } else sessionStorage.removeItem(privacyKey)
    privateMode = enabled
    return true
  } catch { return false }
}

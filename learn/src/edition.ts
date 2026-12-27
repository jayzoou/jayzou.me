// The public client and its server-rendered HTML share one build-time switch.
// Tools that read the course catalogue in Node do not run the Vite transform.
declare const __LEARN_PUBLIC__: boolean
export const publicEdition = typeof __LEARN_PUBLIC__ !== 'undefined' && __LEARN_PUBLIC__

const prefix = publicEdition ? 'public.v1.' : ''
export const storageKey = (key: string) => prefix + key

// Keep logical keys stable for backups. No migration or fallback to unprefixed data.
function scopedStorage(session: boolean) {
  const source = () => session ? sessionStorage : localStorage
  return {
    getItem: (key: string) => source().getItem(storageKey(key)),
    setItem: (key: string, value: string) => source().setItem(storageKey(key), value),
    removeItem: (key: string) => source().removeItem(storageKey(key)),
    keys() {
      const store = source()
      const keys: string[] = []
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i)
        if (key?.startsWith(prefix)) keys.push(key.slice(prefix.length))
      }
      return keys
    },
  }
}

export const local = scopedStorage(false)
export const sessionData = scopedStorage(true)

import { z } from 'zod'
import { githubOwner, isRepositoryName, type ProjectActivity } from '../../shared/activity.js'

const day = 86_400_000
const interval = 5 * 60_000
const user = 'https://api.github.com/users/' + githubOwner
const repoName = z.string().refine(isRepositoryName)
const repository = z.object({
  name: repoName, full_name: z.string(), private: z.literal(false), fork: z.literal(false),
  created_at: z.iso.datetime(), pushed_at: z.iso.datetime().nullable(),
})
const event = z.object({
  type: z.enum(['PushEvent', 'ReleaseEvent']), public: z.literal(true),
  actor: z.object({ login: z.literal(githubOwner) }), repo: z.object({ name: z.string() }),
  created_at: z.iso.datetime(),
})

// Only publish activity for repositories still present in the public owner list.
// For each project, prefer milestones to a burst of pushes on the same day.
function summarize(repos: unknown[], events: unknown[], now: number): ProjectActivity[] {
  const recent = events.flatMap(raw => {
    const parsed = event.safeParse(raw)
    return parsed.success && Date.parse(parsed.data.created_at) <= now ? [parsed.data] : []
  })
  const rows: ProjectActivity[] = []
  for (const raw of repos) {
    const parsed = repository.safeParse(raw)
    if (!parsed.success) continue
    const { name: repo, full_name, created_at, pushed_at } = parsed.data
    if (full_name !== githubOwner + '/' + repo) continue
    const created = Date.parse(created_at)
    const pushed = pushed_at && Date.parse(pushed_at) <= now ? Date.parse(pushed_at) : 0
    const actions = recent.filter(item => item.repo.name === full_name)
    const latest = Math.max(created, pushed, ...actions.map(item => Date.parse(item.created_at)))
    if (latest > now || latest < now - 30 * day) continue
    const batch = actions.filter(item => Date.parse(item.created_at) > latest - day)
    const release = Math.max(...batch.filter(item => item.type === 'ReleaseEvent').map(item => Date.parse(item.created_at)))
    if (release > 0) rows.push({ kind: 'release', repo, at: release })
    else if (created > latest - day) rows.push({ kind: 'created', repo, at: created })
    else if (batch.length) rows.push({ kind: 'push', repo, at: Math.max(...batch.map(item => Date.parse(item.created_at))), pushes: batch.length })
    else if (pushed) rows.push({ kind: 'updated', repo, at: pushed })
  }
  return rows.sort((a, b) => b.at - a.at)
}

export function createProjectFeed(request = fetch, clock = Date.now) {
  let nextCheck = 0
  let pending: Promise<ProjectActivity[]> | undefined
  let cache: ProjectActivity[] = []
  async function read(path: string): Promise<unknown[]> {
    const response = await request(user + path, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'jayzou.me' },
      signal: AbortSignal.timeout(4500),
    })
    const wait = Number(response.headers.get('x-poll-interval') || response.headers.get('retry-after'))
    if (Number.isFinite(wait)) nextCheck = Math.max(nextCheck, clock() + wait * 1000)
    if (!response.ok) return []
    const data: unknown = await response.json()
    return Array.isArray(data) ? data : []
  }
  return () => {
    if (pending) return pending
    if (clock() < nextCheck) return Promise.resolve(cache)
    nextCheck = clock() + interval
    pending = Promise.all([
      read('/repos?type=owner&sort=updated&per_page=100').catch(() => []),
      read('/events/public?per_page=100').catch(() => []),
    ]).then(([repos, events]) => {
      cache = summarize(repos, events, clock())
      return cache
    }).finally(() => { pending = undefined })
    return pending
  }
}

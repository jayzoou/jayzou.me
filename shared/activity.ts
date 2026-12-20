export const activityPath = '/api/activity'
export const workingHeader = 'x-codex-working'
export const publicActivityHeader = 'x-activity-public'
export const githubOwner = 'jayzoou'

export interface ProjectActivity {
  kind: 'created' | 'release' | 'push' | 'updated'
  repo: string
  at: number
  pushes?: number
}

export function isRepositoryName(name: unknown): name is string {
  return typeof name === 'string' && /^(?!\.{1,2}$)[\w.-]{1,100}$/.test(name)
}

// The browser creates links itself, never from a URL in an API response.
export function isProjectActivity(value: unknown): value is ProjectActivity {
  return !!value && typeof value === 'object'
    && 'kind' in value && (value.kind === 'created' || value.kind === 'release' || value.kind === 'push' || value.kind === 'updated')
    && 'repo' in value && isRepositoryName(value.repo)
    && 'at' in value && typeof value.at === 'number' && Number.isSafeInteger(value.at) && value.at > 0 && value.at < 1e13
    && (!('pushes' in value) || (typeof value.pushes === 'number' && Number.isInteger(value.pushes) && value.pushes > 0 && value.pushes <= 100))
}

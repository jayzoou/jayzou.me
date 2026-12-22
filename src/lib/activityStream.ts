import { activityPath, dailyMood, dailyMoodHeader, deskTask, isProjectActivity, isTrack, poseHeader, restPose, stretchHeader, taskHeader, trackHeader, workingHeader, writingHeader, type DeskPresence, type ProjectActivity } from '../../shared/activity'
import { apiUrl } from './apiUrl'

function snapshotTrack(header: string | null) {
  if (!header) return
  try {
    const track: unknown = JSON.parse(decodeURIComponent(header))
    if (isTrack(track)) return track
  } catch { return }
}

// This endpoint emits single-line JSON events. The same URL also accepts snapshot
// requests for older deployments, buffered proxies and disconnected streams.
export function watchActivity(
  onProjects: (projects: ProjectActivity[], failed: boolean) => void,
  onPresence: (presence?: DeskPresence) => void,
) {
  let current: AbortController | undefined
  let retry: number | undefined

  function stop() {
    window.clearTimeout(retry)
    current?.abort()
    current = undefined
    onPresence()
  }

  async function connect(stream: boolean) {
    const controller = new AbortController()
    current = controller
    const { signal } = controller
    let deadline: number | undefined
    const arm = (ms: number) => {
      window.clearTimeout(deadline)
      deadline = window.setTimeout(() => controller.abort(), ms)
    }
    const projects = (data: unknown) => {
      if (!Array.isArray(data)) throw new Error('Invalid activity list')
      onProjects(data.filter(isProjectActivity).slice(0, 100), false)
    }
    arm(8000)
    try {
      const response = await fetch(apiUrl(activityPath), {
        signal, credentials: 'omit', cache: 'no-store',
        headers: { Accept: stream ? 'text/event-stream' : 'application/json' },
      })
      if (!response.ok) throw new Error('Activity unavailable')
      if (!response.headers.get('Content-Type')?.startsWith('text/event-stream')) {
        const data: unknown = await response.json()
        if (signal.aborted) return
        projects(data)
        const flag = response.headers.get(workingHeader)
        const track = snapshotTrack(response.headers.get(trackHeader))
        const writing = response.headers.get(writingHeader) === '1'
        const task = deskTask(response.headers.get(taskHeader))
        const pose = flag === '0' ? restPose(response.headers.get(poseHeader)) : undefined
        onPresence({ working: flag === '1', writing, task, track, pose, stretch: response.headers.get(stretchHeader) === '1',
          dailyMood: dailyMood(response.headers.get(dailyMoodHeader)) })
        // Keep local snapshot sampling within the 15s continuity window.
        const delay = track || writing || task || pose ? 5000 : flag === '0' ? 10_000 : flag === '1' ? 15_000 : stream ? 300_000 : 30_000
        retry = window.setTimeout(() => void connect(true), delay)
        return
      }
      if (!response.body) throw new Error('Empty activity stream')
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      while (!signal.aborted) {
        const { done, value } = await reader.read()
        if (done) throw new Error('Activity stream ended')
        if (signal.aborted) return
        arm(35_000)
        buffer += value
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        if (buffer.length > 64_000) throw new Error('Invalid activity frame')
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const update: unknown = JSON.parse(line.slice(5))
          if (!update || typeof update !== 'object') continue
          if ('projects' in update) projects(update.projects)
          if ('working' in update && typeof update.working === 'boolean') {
            const track = 'track' in update && isTrack(update.track) ? update.track : undefined
            const task = 'task' in update ? deskTask(update.task) : undefined
            const pose = 'pose' in update ? restPose(update.pose) : undefined
            const stretch = 'stretch' in update && update.stretch === true
            onPresence({ working: update.working, writing: 'writing' in update && update.writing === true, task, track, pose, stretch,
              dailyMood: 'dailyMood' in update ? dailyMood(update.dailyMood) : undefined })
          }
        }
      }
    } catch {
      controller.abort()
      if (current !== controller) return
      onPresence()
      if (!stream) onProjects([], true)
      retry = window.setTimeout(() => void connect(!stream), stream ? 1000 : 15_000)
    } finally {
      window.clearTimeout(deadline)
    }
  }

  function resume() {
    stop()
    if (!document.hidden && navigator.onLine) void connect(true)
  }
  resume()
  document.addEventListener('visibilitychange', resume)
  window.addEventListener('offline', stop)
  window.addEventListener('online', resume)
  return () => {
    document.removeEventListener('visibilitychange', resume)
    window.removeEventListener('offline', stop)
    window.removeEventListener('online', resume)
    stop()
  }
}

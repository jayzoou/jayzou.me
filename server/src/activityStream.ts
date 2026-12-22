import type { DeskPresence, ProjectActivity } from '../../shared/activity.js'

type Subscriber = (frame: Uint8Array) => void
const encoder = new TextEncoder()
const frame = (data: { projects: ProjectActivity[] } | DeskPresence) =>
  encoder.encode('data: ' + JSON.stringify(data) + '\n\n')
const heartbeat = encoder.encode(': alive\n\n')

// One set of clocks per API process. The route selects who can see this source.
export function createActivityStream(feed: () => Promise<ProjectActivity[]>, readPresence?: () => Promise<DeskPresence | undefined> | DeskPresence) {
  const clients = new Set<Subscriber>()
  const viewers = new Set<Subscriber>()
  let pulse: NodeJS.Timeout | undefined
  let status: NodeJS.Timeout | undefined
  let projects: ProjectActivity[] | undefined
  let last: DeskPresence | undefined
  let checkedAt = 0
  let reading = false

  async function refresh() {
    const next = await feed().catch(() => [])
    if (!clients.size || next === projects) return
    projects = next
    const event = frame({ projects })
    for (const send of clients) send(event)
  }

  async function presence() {
    if (reading || !readPresence) return
    reading = true
    const next = await readPresence() ?? { working: false }
    checkedAt = Date.now()
    reading = false
    if (!viewers.size || (next.working === last?.working && next.writing === last.writing
      && next.task === last.task && next.pose === last.pose && next.stretch === last.stretch && next.dailyMood === last.dailyMood
      && next.track?.title === last.track?.title && next.track?.artist === last.track?.artist)) return
    last = next
    const event = frame(next)
    for (const send of viewers) send(event)
  }

  return (signal: AbortSignal, includePresence: boolean) => {
    // Excess or slow connections can use the ordinary snapshot endpoint.
    if (clients.size >= 128 || signal.aborted) return
    let detach: () => void
    return new ReadableStream<Uint8Array>({
      start(controller) {
        function close() {
          detach()
          controller.close()
        }
        function send(data: Uint8Array) {
          if ((controller.desiredSize ?? 0) < -4) close()
          else controller.enqueue(data)
        }
        detach = () => {
          signal.removeEventListener('abort', close)
          viewers.delete(send)
          clients.delete(send)
          if (!viewers.size) {
            clearInterval(status)
            status = undefined
            last = undefined
          }
          if (!clients.size) {
            clearInterval(pulse)
            pulse = undefined
            projects = undefined
          }
        }
        signal.addEventListener('abort', close, { once: true })
        clients.add(send)
        if (projects) send(frame({ projects }))
        if (!pulse) {
          send(heartbeat)
          void refresh()
          pulse = setInterval(() => {
            for (const client of clients) client(heartbeat)
            // The upstream feed shares its own cache and GitHub rate limits.
            void refresh()
          }, 15_000).unref()
        }
        if (includePresence && readPresence) {
          viewers.add(send)
          // Recheck after a suspended API process before replaying a pose.
          if ((last?.pose || last?.stretch || last?.dailyMood) && Date.now() - checkedAt >= 15_000) last = undefined
          if (last) send(frame(last))
          if (!status) {
            void presence()
            status = setInterval(presence, 1000).unref()
          }
        }
      },
      cancel() { detach() },
    })
  }
}

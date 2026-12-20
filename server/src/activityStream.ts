import type { ProjectActivity } from '../../shared/activity.js'

type Subscriber = (frame: Uint8Array) => void
const encoder = new TextEncoder()
const frame = (data: { projects: ProjectActivity[] } | { working: boolean }) =>
  encoder.encode('data: ' + JSON.stringify(data) + '\n\n')
const heartbeat = encoder.encode(': alive\n\n')

// One set of clocks per API process. The route selects who can see this source.
export function createActivityStream(feed: () => Promise<ProjectActivity[]>, readPresence?: () => Promise<boolean | undefined> | boolean) {
  const clients = new Set<Subscriber>()
  const viewers = new Set<Subscriber>()
  let pulse: NodeJS.Timeout | undefined
  let status: NodeJS.Timeout | undefined
  let projects: ProjectActivity[] | undefined
  let working: boolean | undefined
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
    const next = await readPresence() ?? false
    reading = false
    if (!viewers.size || next === working) return
    working = next
    const event = frame({ working })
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
            working = undefined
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
          if (working !== undefined) send(frame({ working }))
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

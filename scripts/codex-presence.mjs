// Standalone user hook. No repository imports, network, logs or worktree access.
import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readdirSync, statSync, unlinkSync, utimesSync } from 'node:fs'

const directory = new URL('./active/', import.meta.url)
const digest = value => createHash('sha256').update(value).digest('hex')

function record({ hook_event_name: event, session_id: session, turn_id: turn }) {
  if (typeof session !== 'string' || !session || !existsSync(new URL('./enabled', import.meta.url))) return
  const prefix = digest(session) + '-'
  const now = new Date()
  if (event === 'SessionEnd' || event === 'UserPromptSubmit') {
    for (const name of readdirSync(directory)) {
      if (!/^[a-f0-9]{64}-[a-f0-9]{64}$/.test(name)) continue
      const file = new URL(name, directory)
      try {
        if ((event === 'SessionEnd' && name.startsWith(prefix)) || now.getTime() - statSync(file).mtimeMs > 300_000) {
          unlinkSync(file)
        }
      } catch { /* A concurrent session can remove its own marker. */ }
    }
  }
  if (typeof turn !== 'string' || !turn) return
  const file = new URL(prefix + digest(turn), directory)
  if (event === 'UserPromptSubmit') closeSync(openSync(file, 'w', 0o600))
  // A late tool event must never bring back a stopped turn.
  if (event === 'PreToolUse') utimesSync(file, now, now)
  if (event === 'Stop' || event === 'Interrupt') unlinkSync(file)
}

try {
  let input = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    if (input.length + chunk.length > 4_194_304) break
    input += chunk
  }
  record(JSON.parse(input))
} catch { /* Status is optional. Never print errors containing hook input. */ }
process.stdout.write('{}')

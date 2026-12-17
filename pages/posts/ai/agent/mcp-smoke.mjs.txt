import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const LAB = import.meta.dirname
const serverEntry = process.env.SERVER_ENTRY ?? join(LAB, 'mcp-server/src/index.mjs')
const fixtures = join(LAB, 'fixtures')
const cache = join(LAB, '../../node_modules/.cache/agent-lab')

async function connect(root) {
  const client = new Client({ name: 'agent-lab-smoke', version: '0.0.0' })
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [serverEntry, '--root', root],
    stderr: 'pipe',
  }))
  return client
}
const payload = result => JSON.parse(result.content[0].text)

await mkdir(cache, { recursive: true })
const bigRoot = join(cache, 'big-repo')
await mkdir(join(bigRoot, 'src/components'), { recursive: true })
await writeFile(join(bigRoot, 'package.json'), '{"name":"big-repo"}\n')
for (let i = 0; i < 55; i++) {
  await writeFile(join(bigRoot, 'src/components', `C${i}.tsx`), 'export default function C() { return null }\n')
}

const records = []
const check = (name, pass, detail) => {
  records.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail).slice(0, 160))
}

const demo = await connect(join(fixtures, 'demo-repo'))
const tools = await demo.listTools()
check('discover two tools without model', tools.tools.map(t => t.name).sort().join(',') === 'analyzePackageJson,listComponents', tools.tools.map(t => t.name))
const manifest = payload(await demo.callTool({ name: 'analyzePackageJson', arguments: {} }))
check('dependency summary', manifest.ok && manifest.depsCount === 2 && manifest.devDepsCount === 2 && manifest.scripts.includes('build'), manifest)
const components = payload(await demo.callTool({ name: 'listComponents', arguments: {} }))
check('component candidates skip tests/stories', components.ok && components.candidates.length === 4 && !components.candidates.some(c => /test|stories/.test(c)), components.candidates)
await demo.close()

const broken = await connect(join(fixtures, 'broken-manifest-repo'))
const badManifest = await broken.callTool({ name: 'analyzePackageJson', arguments: {} })
const badPayload = payload(badManifest)
check('invalid manifest is error not zero', badManifest.isError === true && badPayload.code === 'INVALID_PACKAGE_JSON', badPayload)
const stillAlive = payload(await broken.callTool({ name: 'listComponents', arguments: {} }))
check('connection usable after business error', stillAlive.ok && stillAlive.candidates.length === 2, stillAlive.candidates)
await broken.close()

const empty = await connect(join(fixtures, 'no-components-repo'))
const missing = payload(await empty.callTool({ name: 'listComponents', arguments: {} }))
check('missing directory reported not zero components', missing.ok && missing.exists === false && missing.candidates.length === 0, missing)
await empty.close()

const big = await connect(bigRoot)
const truncated = payload(await big.callTool({ name: 'listComponents', arguments: {} }))
check('scan truncation flagged', truncated.ok && truncated.truncated === true && truncated.candidates.length === 50 && truncated.scannedEntries > 50, { candidates: truncated.candidates.length, scanned: truncated.scannedEntries })
await big.close()

const scope = await connect(fixtures)
const outside = await scope.callTool({ name: 'analyzePackageJson', arguments: {} })
check('no arbitrary read outside configured root', payload(outside).code === 'PACKAGE_JSON_NOT_FOUND', payload(outside))
await scope.close()

await mkdir(join(LAB, 'results'), { recursive: true })
await writeFile(join(LAB, 'results/mcp-acceptance.json'), JSON.stringify({ ranAt: new Date().toISOString(), serverEntry, records }, null, 2))
const failed = records.filter(r => !r.pass)
console.log(failed.length ? `${failed.length} FAILED` : 'all acceptance checks passed')
process.exit(failed.length ? 1 : 0)
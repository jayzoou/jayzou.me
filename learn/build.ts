import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'vite'
import { paths, titleFor } from './src/course'

const output = '../build/learn'
const renderer = '../build/learn-render'
await build()
await build({ build: { ssr: 'src/server.tsx', outDir: renderer } })
const { render } = await import(renderer + '/server.js')
const shell = await readFile(join(output, 'index.html'), 'utf8')
for (const path of paths) {
  const body: string = await render(path)
  const dir = join(output, path)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'index.html'), shell
    .replace(/<title>.*?<\/title>/, () => '<title>' + titleFor(path) + '</title>')
    .replace('<!--learn-->', () => body))
}

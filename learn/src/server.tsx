import { renderToString } from 'react-dom/server'
import { page } from './page'

export async function render(path: string) {
  return renderToString(await page(path))
}

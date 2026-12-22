import { test, expect } from '@playwright/test'

test('长上下文实验沿分类、阅读模式和课节入口核对三组结果', async ({ page }) => {
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(String(r.status()))})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const path='/posts/ai/context-first-text/'
  await page.goto('/posts/ai/')
  await page.getByRole('link',{name:/上下文越长/}).first().click()
  await expect(page).toHaveURL(path)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://jayzou.me'+path)
  await expect(page.locator('main h1')).toContainText('第一段回答')
  await expect(page.locator('main tbody tr')).toHaveCount(3)
  await expect(page.getByRole('link',{name:/逐轮核对/})).toHaveAttribute('href',/\/courses\/attention-lab\/latency\//)
  await page.goto(path+'?mode=read#heading-2')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
  await expect(page.locator('#heading-2')).toBeInViewport()
  await page.setViewportSize({width:320,height:740})
  await expect(page.locator('main')).toContainText('296 毫秒')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

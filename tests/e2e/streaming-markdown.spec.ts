import { expect, test } from '@playwright/test'

test('从分类进入流式 Markdown，直接阅读与小屏锚点一致', async ({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(String(r.status()))})
  const url='/posts/frontend/streaming-markdown/'
  await page.goto('/posts/frontend/')
  await page.getByRole('link',{name:/聊天里的星号/}).first().click()
  await expect(page).toHaveURL(url)
  await expect(page.locator('h1')).toContainText('聊天里的星号')
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://jayzou.me'+url)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content',/按空行缓存/)
  await expect(page.locator('main pre').first()).toContainText('运费**')
  await expect(page.locator('main')).toContainText('引用式链接')
  await page.goto(url+'?mode=read#heading-2')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
  await expect(page.locator('#heading-2')).toBeInViewport()
  const screen=page.viewportSize()!
  const sizes=[]
  for (const path of [url,'/posts/frontend/cache/']){
    await page.setViewportSize(screen)
    await page.goto(path)
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
    await expect(page.locator('h1')).toBeVisible()
    sizes.push(await page.locator('h1').evaluate(el=>getComputedStyle(el).fontSize))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.setViewportSize({width:320,height:660})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  }
  expect(sizes[0]).toBe(sizes[1])
  expect(errors).toEqual([])
})

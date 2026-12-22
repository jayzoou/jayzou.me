import {expect,test} from '@playwright/test'

test('全文问答实验的数字、课程入口和窄屏阅读', async ({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(String(r.status()))})
  const path='/posts/ai/full-context-or-retrieval/'
  await page.goto('/posts/ai/')
  await page.getByRole('link',{name:/资料能全部放进/}).first().click()
  await expect(page).toHaveURL(path)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://jayzou.me'+path)
  await expect(page.locator('main h1')).toContainText('还需要检索吗')
  await expect(page.locator('main table').first()).toContainText('7,212')
  await expect(page.getByRole('link',{name:/给这三份回答/})).toHaveAttribute('href',/\/courses\/retrieval-decisions\/compare\//)
  await page.goto(path+'?mode=read#heading-2')
  await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
  await expect(page.locator('#heading-2')).toBeInViewport()
  await page.setViewportSize({width:320,height:760})
  await expect(page.locator('main')).toContainText('固定为 10%')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

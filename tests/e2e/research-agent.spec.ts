import {expect,test} from '@playwright/test'

test('调研台对照从分类可达，窄屏能核对扫描范围和失败路径',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(String(r.status()))})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const path='/posts/ai/research-agent-or-tools/'
 await page.goto('/posts/ai/')
 await page.getByRole('link',{name:/通用 Agent 能用/}).first().click()
 await expect(page).toHaveURL(path)
 await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://jayzou.me'+path)
 await expect(page.locator('main h1')).toContainText('做调研台')
 await expect(page.locator('main pre').first()).toContainText('scannedEntries')
 await expect(page.getByRole('link',{name:/去学习站，核对这七个条目/})).toHaveAttribute('href',/\/courses\/research-agent\/hosts\//)
 await page.goto(path+'?mode=read#heading-2')
 await expect(page.locator('#root')).toHaveAttribute('data-hydrated','true')
 await expect(page.locator('#heading-2')).toBeInViewport()
 await page.setViewportSize({width:320,height:750})
 await expect(page.locator('main')).toContainText('INVALID_PACKAGE_JSON')
 await expect(page.locator('main')).toContainText('NO_BODY')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 expect(errors).toEqual([])
})

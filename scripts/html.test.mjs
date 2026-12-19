import assert from 'node:assert/strict'
import test from 'node:test'
import { parse } from 'parse5'
import { auditHead } from './lib/html.mjs'

const metadata = { title: 'A < B & "C"', description: 'Read "quoted" <code>', canonical: 'https://jayzou.me/posts/topic/', noindex: true }
const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">'
const title = '<title>A &lt; B &amp; &quot;C&quot;</title>'
const robots = '<meta name="robots" content="noindex">'
const head = `${viewport}<link rel="icon" href="/favicon.svg">${title}
  <meta name="description" content="Read &quot;quoted&quot; &lt;code&gt;">
  <link rel="canonical" href="https://jayzou.me/posts/topic/">${robots}`
function check(tags, expected = metadata) {
  const doc = parse(`<!doctype html><html lang="zh-CN"><head>${tags}</head><body><main>${title}</main></body></html>`)
  return auditHead(doc.childNodes.find(node => node.tagName === 'html'), expected)
}

test('escaped metadata is decoded and a title in the body cannot replace a missing head title', () => {
  assert.deepEqual(check(head), [])
  assert.ok(check(head.replace(title, '')).includes('title differs from catalog'))
})

test('the catalog controls noindex, including after an article is published', () => {
  const published = { ...metadata, noindex: false }
  assert.ok(check(head, published).includes('robots differs from catalog status'))
  assert.deepEqual(check(head.replace(robots, ''), published), [])
})

test('duplicate head tags and missing safe-area settings fail validation', () => {
  assert.ok(check(head + viewport).includes('duplicate viewport'))
  assert.ok(check(head + title).includes('duplicate title'))
  assert.ok(check(head.replace(', viewport-fit=cover', '')).includes('missing or incorrect viewport'))
  assert.ok(check(head.replace('/favicon.svg', '/missing.svg')).includes('missing or incorrect site icon'))
})

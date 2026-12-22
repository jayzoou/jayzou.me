import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readingPrompt } from '../src/chatReference.ts'

test('文章陪读按疑问决定举例，保留比较与引用规则', () => {
  const reading = { sources: [], continued: true, comparison: false }
  const ordinary = readingPrompt(reading, false)
  assert.match(ordinary, /例子能澄清误解时再举/)
  assert.match(ordinary, /只有在原文直接支持结论时/)
  assert.match(readingPrompt({ ...reading, comparison: true }, true), /分开说明两个对象/)
  assert.match(readingPrompt(reading, true), /只用纯文字/)
})

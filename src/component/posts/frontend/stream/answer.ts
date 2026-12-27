export function answer(length: number) {
  return Array.from({ length }, (_, i) => '第 ' + (i + 1) + ' 段，**输入响应**和 `Markdown` 渲染都可能占用主线程。\n\n').join('')
}

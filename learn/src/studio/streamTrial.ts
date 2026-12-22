// Run the student's actual document in a fresh sandbox. Drive its controls just as the learner would.
export const trialDriver = `<script>
window.addEventListener('load', async () => {
  const get = id => {
    const el = document.getElementById(id)
    if (!el) throw Error('找不到 #' + id + '，请检查预览中的控件。')
    return el
  }
  async function send(mode, code) {
    const count = document.querySelectorAll('#list .assistant').length
    if (code) {
      get('scenario').value = mode
      if(get('scenario').value!==mode) throw Error('模拟场景不可用。')
      get('draft').value = '记住，我的代号是' + code
      get('send').click()
    } else get('follow').click()
    const start = Date.now()
    while (get('send').disabled || document.querySelectorAll('#list .assistant').length <= count) {
      if (Date.now()-start>4500) throw Error('未收到回复，请在运行预览中检查发送逻辑。')
      await new Promise(resolve=>setTimeout(resolve,40))
    }
    return [...document.querySelectorAll('#list .assistant')].at(-1).textContent
  }
  try {
    for (const mode of ['normal','broken']) {
      const visible = await send(mode,mode==='normal'?'青梧':'松林')
      const reply = await send('normal')
      parent.postMessage({trial:mode, visible, reply, request:get('request').textContent},'*')
    }
  } catch(e) {
    parent.postMessage({studioError:e.message},'*')
  }
})
</script>`

export type TrialCase = {
  mode: 'normal' | 'broken'
  request: { role: string; content: string }[]
  reply: string
  passed: boolean
}
export type Proof = { cases: TrialCase[]; testedAt: number; version: 1 }
export type StreamDraft = { proof?: Proof; previousProof?: Proof; source: string }
export const streamKey = 'jay.studio.v1.stream'

export function evaluateTrial(data: { trial: string; visible: string; reply: string; request: string }): TrialCase {
  if (typeof data.request !== 'string' || data.request.length > 8000 || typeof data.reply !== 'string') throw Error()
  const request: unknown = JSON.parse(data.request)
  if (
    !Array.isArray(request) ||
    !request.every((row) => row && typeof row.role === 'string' && typeof row.content === 'string')
  )
    throw Error()
  const normal = data.trial === 'normal'
  const expected = ['记住，我的代号是青梧', '你好青梧', '我的代号是什么？']
  if (!normal) expected.push('你的代号是青梧。', '我的代号是什么？')
  const matches =
    request.length === expected.length &&
    request.every((row, i) => row.role === (i % 2 ? 'assistant' : 'user') && row.content === expected[i])
  return {
    mode: normal ? 'normal' : 'broken',
    reply: data.reply.slice(0, 160),
    request: request.map(({ role, content }) => ({ role, content })),
    passed: matches && data.reply === '你的代号是青梧。' && data.visible === (normal ? '你好青梧' : '你好松林'),
  }
}

export function passed(proof?: Proof) {
  return proof?.version === 1 && proof.cases.length === 2 && proof.cases.every((row) => row.passed)
}
export function proofSummary(proof: Proof) {
  const [normal, broken] = proof.cases
  const verdict = passed(proof) ? '两项通过' : '有未通过项'
  const time = new Date(proof.testedAt).toLocaleString('zh-CN')
  return `对话框第 3 节 · ${time} · ${verdict}\n正常结束后，阿橘回答「${normal.reply}」\n断流后，阿橘回答「${broken.reply}」\n两次追问分别发送了 ${normal.request.length} 和 ${broken.request.length} 条消息。`
}

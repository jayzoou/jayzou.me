import { Download } from './Build'
import { client, modelExample, server } from './model'

export function ModelGuide() {
  return <section className="explain" id="connect">
    <h2>把本地回答换成模型回复</h2>
    <p>到这里，输入、逐段显示、追问和错误处理都已接通。要接真实模型，只替换 model 这一层。让浏览器请求自己的 Node 服务，由它读取密钥、转发请求，再把响应流传回原来的气泡。</p>
    <details className="acceptance">
      <summary>选做 · 在自己电脑上接一个模型</summary>
      <p>下载下面的单文件示例。它包含 V5 页面和一个本机服务，适用于每个事件只有一行 data、增量正文位于 choices[0].delta.content、以 [DONE] 结束的接口。</p>
      <Download name="coach.mjs" source={modelExample()} label="下载带模型接口的示例"/>
      <p>在同一目录新建 .env，填入你使用的完整接口地址、模型名和密钥。密钥仅放在本地配置里，不要写进网页或提交到仓库。</p>
      <pre tabIndex={0}>{'MODEL_URL=你的完整接口地址\nMODEL_NAME=模型名\nMODEL_API_KEY=你的密钥'}</pre>
      <p>用 Node.js 22 在这个目录运行下面的命令，打开终端打印的本机地址。</p>
      <pre tabIndex={0}>node --env-file=.env coach.mjs</pre>
      <p>在下载版中点发送，会把问题和已完成的对话发给你配置的服务，可能产生费用。先选正常对话，使用测试内容。回执、冲突和数据库仍是教学模拟，刷新会清空。部署前还需要实现持久化、身份校验和请求限额。</p>
    </details>
    <details className="acceptance file-view"><summary>看浏览器怎样逐段读取模型回复</summary>
      <p>网络分块可能刚好落在一个汉字或 JSON 中间。先持续解码，再按空行切出完整事件，把最后那段留到下次读取。</p>
      <pre tabIndex={0}>{client}</pre>
    </details>
    <details className="acceptance file-view"><summary>看 Node 怎样转发请求和停止信号</summary>
      <pre tabIndex={0}>{server}</pre>
    </details>
  </section>
}

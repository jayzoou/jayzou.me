import type { LessonStep, LessonNode as RagNode } from './lesson.js'
export type { LessonStep, RagNode }

export const ragHelpPath = '/api/articles/rag/help'
export const ragPath = '/posts/ai/rag-knowledge-base/'
export const revision = 'd5aeaf5'
function lesson(label: string, file: string, start: number, end: number, why: string): LessonStep {
  return { label, file, start, end, why }
}

// The same implementation serves both callers. Keep steps 0–2 stable for existing links.
export const embeddingFile = 'lib/rag/embedding.mjs'
const embeddingSteps = [
  lesson('共用 embedBatch', embeddingFile, 1, 32, '两个调用方都从这里导入 model 和 embedBatch。默认用 bge-m3。检查每段输入后，将 texts 整批交给 Ollama，禁止静默截断，再核对返回条数。'),
  lesson('校验向量', embeddingFile, 33, 41, '文档和问题共用相同的检查。每条向量必须有 1024 个有限数值，而且不能全为零。'),
]

const ingest: RagNode[] = [
  {
    id: 'upload', lane: 'client', column: 0, label: '选择文档', name: 'FormData', payload: 'form',
    tip: { question: '同名文件重新上传，会多出一份吗？', step: 2,
      answer: '这个项目用文件名算文档 ID。同名的《图书馆指南》上传成功后会替换旧版。想保留两版，可以先给文件名加上日期。' },
    plain: '先上传《图书馆指南》，待会儿用它查周日的闭馆时间。', technical: '选中文件后，用 FormData 的 file 字段上传。请求体保留原始文件。',
    example: '图书馆指南.md → /api/upload', counter: '只传文件名，服务端拿不到正文。',
    focus: [35, 37], initial: 0,
    steps: [
      lesson('上传文件', 'app/upload/page.tsx', 35, 42, '提交表单后，先检查 HTTP 状态，再逐条读取处理进度。'),
      lesson('接收文件', 'app/api/upload/route.ts', 12, 26, '路由取出 file，检查体积和扩展名，拒绝空文件。'),
      lesson('确定文档 ID', 'lib/ingest/pipeline.mjs', 43, 49, '对规范化后的文件名计算哈希，取前 24 位作为 docId。'),
    ],
  },
  {
    id: 'validate', lane: 'service', column: 0, label: '检查文件', name: '校验上传', payload: 'file',
    tip: { question: '浏览器已限制了文件类型，后端还要检查吗？', step: 0,
      answer: '请求可以绕过上传页面。后端会检查文件是否为空、是否超过 10 MiB，再检查扩展名。把图片改名为 .pdf 仍可能通过这一关，解析时才会发现问题。' },
    plain: '后端先检查文件大小和扩展名。文件内容能不能读出来，还要看下一步。', technical: '解析 multipart 表单，检查文件类型、空文件、大小与扩展名。通过后才进入解析。',
    example: 'Markdown · 不超过 10 MiB → 接受', counter: '空文件会收到 400。超过 10 MiB 则返回 413。',
    focus: [13, 16], initial: 0,
    steps: [
      lesson('检查参数', 'app/api/upload/route.ts', 12, 26, '只接受非空 Markdown 和 PDF。只取基础文件名，避免用户提供目录。'),
      lesson('启动任务', 'app/api/upload/route.ts', 42, 51, '文件临时落盘，调用 ingestFile，传入进度回调和取消信号。'),
    ],
  },
  {
    id: 'parse', lane: 'service', column: 1, label: '文档解析', name: '解析标题', payload: 'sections',
    tip: { question: '为什么遇到新标题，要先把上一节存起来？', step: 1,
      answer: '读到「西馆」时，手里还有「东馆」的开放时间。先存正文，再换标题，才不会把东馆的时间记到西馆名下。' },
    plain: '把文件读成正文，同时记住每段属于哪个标题。', technical: '遍历 Markdown 语法树。遇到新标题先结束上一节，再更新标题栈，保存完整出处。',
    example: '图书馆指南 → 开放时间 → 周日 9:00–17:00', counter: '去掉标题，两个分馆都写着「开放时间」，读者就不知道是哪一家了。',
    focus: [37, 40], initial: 1,
    steps: [
      lesson('读取文档', 'lib/ingest/pipeline.mjs', 35, 41, '解析器按页或标题分段，报告跳过的空白页。'),
      lesson('遍历标题', 'scripts/read-document.mjs', 32, 46, '遇到标题先结束上一节，再更新标题栈。'),
      lesson('保留出处', 'lib/ingest/pipeline.mjs', 69, 80, '每段正文记录标题路径、文件名和原文偏移。'),
    ],
  },
  {
    id: 'chunk', lane: 'service', column: 2, label: '切成小段', name: '切分文本', payload: 'chunks',
    tip: { question: '一段没超过 512 个 token，为什么还可能编码失败？', step: 4,
      answer: '切分时数的是 token，编码前还会检查字符串长度。比如一段英文只有 300 个 token，但长度达到 1,200，就会触发 1,000 的上限。' },
    plain: '长文档按内容分段，每段都带上原来的位置。', technical: '按 token 计数分块，预算为 512，相邻块最多回带 64 个 token。受保护的表格和代码块保持完整。',
    example: '开放时间 · 周日 9:00–17:00 → 片段 A', counter: '只按字数切，可能把「周日」和「17:00」分在两段。',
    focus: [52, 56], initial: 0,
    steps: [
      lesson('计算预算', 'lib/ingest/pipeline.mjs', 43, 56, 'tokenizer 负责计数，实际切分函数接收预算和重叠上限。'),
      lesson('保护表格', 'scripts/chunk-document.mjs', 54, 67, '受保护的块直接保留，其余正文进入 splitPlain。'),
      lesson('组合片段', 'scripts/chunk-document.mjs', 69, 87, '按范围累积小段，在预算内组成一个完整片段。'),
      lesson('处理重叠', 'scripts/chunk-document.mjs', 94, 114, '从上个片段末尾回带上下文。不能超过 64 个 token，也不能超过当前块剩余空间。'),
      lesson('编码长度限制', embeddingFile, 7, 16, '编码时用 JavaScript 字符串的 length 检查每段，最多 1000 个 UTF-16 码元。这个限制和切分时的 token 预算要同时满足。'),
    ],
  },
  {
    id: 'embed', lane: 'encoder', column: 2, label: '转成向量', name: '批量编码', payload: 'embeddings',
    tip: { question: '一批发了 8 段，收到 8 条向量就够了吗？', step: 0,
      answer: '还得保证顺序一致。程序按下标把向量写回原文。要是前两条对调，搜「周日」就可能拿到周六的时间。数量和维度检查都发现不了这种错位。' },
    plain: '把每段话变成一串数字，方便以后拿问题来比较。', technical: 'pipeline.mjs 每批最多取 8 段正文，调用 lib/rag/embedding.mjs 的 embedBatch。检索问题时也走这个函数。',
    example: '一批段落 → 每段 1024 个数', counter: '就算返回了 1024 个数，如果全是 0，这条向量也没有方向，没法用它算余弦相似度。',
    focus: [6, 9], initial: 1,
    steps: [
      lesson('批量调用', 'lib/ingest/pipeline.mjs', 138, 149, '把 batch 中每行的 content 组成 texts，按相同下标将 vectors[i] 写回原行。'),
      ...embeddingSteps,
      lesson('记录模型', 'lib/ingest/pipeline.mjs', 69, 81, '准备每行数据时先把 model 写进 metadata.embeddingModel，检索时会用它过滤。'),
    ],
  },
  {
    id: 'store', lane: 'database', column: 3, label: '保存原文', name: '写入数据', payload: 'embedding',
    tip: { question: '为什么先算完所有向量，再删除旧文档？', step: 2,
      answer: '如果最后一批编码失败，旧版还在。等全部向量就绪，删除和写入才一起放进事务，哪一步失败都能回滚。' },
    plain: '每个片段的正文、出处和向量存在同一行，查到片段就能回看原文。', technical: '先在事务中删除旧版本，再分批插入。全部成功后提交，抛错则回滚。',
    example: 'chunks · content + metadata + embedding', counter: '先提交删除，再插入时失败，旧文档也会消失。',
    focus: [114, 117], initial: 1,
    steps: [
      lesson('开启事务', 'lib/ingest/pipeline.mjs', 90, 101, '同一份文档的更新串行执行，删除旧版本后先不提交。'),
      lesson('参数化写入', 'lib/ingest/pipeline.mjs', 103, 118, '每行五个参数，向量和元数据分别转为 vector 与 jsonb。'),
      lesson('提交与回滚', 'lib/ingest/pipeline.mjs', 119, 129, '成功后提交，失败时回滚，最后释放连接。'),
    ],
  },
  {
    id: 'schema', lane: 'vector', column: 3, label: '保存向量', name: '向量列', payload: 'done',
    tip: { question: '从 1024 维换到 768 维，只改模型名够吗？', step: 0,
      answer: '还要改编码函数的维度检查、迁移数据库的向量列和对应索引，再用新模型重新编码文档。直接截掉旧向量的后 256 个数，得不到新模型的结果。' },
    plain: '查询时，数据库用这一列里的向量找出和问题相近的片段。', technical: '在 chunks 表声明 vector 列。余弦距离对应 vector_cosine_ops。这里展示表定义，上一节点的 INSERT 同时写入此列。',
    example: 'chunks.embedding → vector(1024)', counter: '更换到 768 维模型时，原来的 1024 维列无法直接接收结果。',
    focus: [7, 10], initial: 0,
    steps: [
      lesson('定义表和索引', 'db/schema.mjs', 1, 14, '创建向量列，维度与 bge-m3 输出对应。这里声明余弦索引，实际是否使用要看查询计划。'),
      lesson('批量写入', 'lib/ingest/pipeline.mjs', 106, 117, '向量序列化后用 ::vector 转换，元数据转为 jsonb。'),
    ],
  },
  {
    id: 'progress', lane: 'client', column: 4, label: '显示进度', name: '进度事件', payload: '',
    tip: { question: '进度流断了，能确定文档没存上吗？', step: 0,
      answer: '也可能数据库已经提交，只是最后一条完成消息没送到。先查库确认，别仅凭连接断开就判断成败。' },
    plain: '上传进度走完后，页面还会显示编码和保存的进度。', technical: '读取响应流并逐帧解析进度。stage 为 error 时中止，done 才表示成功。',
    example: '上传 → 编码 → 保存 → 完成', counter: '网络连接关闭不代表写入成功，还要确认收到了 done。',
    focus: [57, 60], initial: 0,
    steps: [
      lesson('接收事件', 'app/upload/page.tsx', 44, 66, '先将字节流解码，攒满一个事件再解析 JSON。只有收到 done 事件才算成功。'),
      lesson('完成写入', 'lib/ingest/pipeline.mjs', 151, 155, '提交结束才报告 done，返回文档标识和块数。'),
    ],
  },
]

const answer: RagNode[] = [
  {
    id: 'question', lane: 'client', column: 0, label: '提交问题', name: '发送请求', payload: 'question',
    tip: { question: '页面还留着上一轮，为什么「那周六呢」可能搜不准？', step: 0,
      answer: 'kb-qa 的聊天页只发送最后一个问题。检索时看不到前一句，补成「图书馆周六几点关门」更容易找对。教程里的阿橘另有对话记忆。' },
    plain: '页面上能看到整段对话，后端每次只收到最后一个问题。', technical: 'DefaultChatTransport 从最后一条用户消息中拼接文本，校验后发给 /api/chat。原页面只传 question。',
    example: '{ question: "图书馆周日几点关门？" }', counter: '只追问「那周六呢？」，后端看不到上一轮提到的图书馆。',
    focus: [55, 58], initial: 0,
    steps: [
      lesson('构造请求', 'app/chat/page.tsx', 48, 60, '提取最新用户文本并校验。原页面请求体没有 k 字段。'),
      lesson('接入会话', 'app/chat/page.tsx', 82, 96, '把 transport 交给 useChat。消息列表按每一轮取出自己的来源。'),
      lesson('接收参数', 'app/api/chat/route.ts', 5, 15, '进入后端路由，单独验证问题和 k。'),
    ],
  },
  {
    id: 'request', lane: 'service', column: 1, label: '接收问题', name: '校验请求', payload: 'texts',
    tip: { question: '不填 K、填 0、填「5」有什么区别？', step: 0,
      answer: '省略 K 才会用默认值 5。0 超出范围，带引号的 "5" 是字符串，这两种请求都会被拒绝。' },
    plain: '后端检查问题是否为空或过长，再确定最多找几段资料。', technical: '路由读取 JSON。原请求省略 k 时取 5，显式指定的 k 必须是 1 到 20 的整数。',
    example: 'POST /api/chat → question、k、signal', counter: '传入字符串 "5" 会触发 INVALID_K，原接口只接受整数。',
    focus: [6, 9], initial: 0,
    steps: [
      lesson('校验输入', 'app/api/chat/route.ts', 5, 15, '省略 k 才会使用默认值。越界时返回 400。'),
      lesson('调用检索', 'app/api/chat/route.ts', 57, 67, '把 k 和本次请求的取消信号传给 retrieve。'),
    ],
  },
  {
    id: 'encode', lane: 'encoder', column: 1, label: '理解问题', name: '问题编码', payload: 'vector',
    tip: { question: '问题和文档为什么要使用同一个 Embedding 模型？', step: 1,
      answer: '两边的向量得用同一套坐标。即使都输出 1024 个数，用模型 A 编码「周日」、用模型 B 编码「星期天」，两个向量也可能相距很远。换模型后，要用新模型重新编码已有文档。' },
    plain: '用和资料相同的方法把问题转成数字，方便比较意思。', technical: 'retrieve.mjs 复用 lib/rag/embedding.mjs 的 embedBatch。单个问题也传 texts: [query]，从 embeddings[0] 取出查询向量。',
    example: '“周日几点关门” → 1024 个数', counter: '只改查询端的模型名，旧片段就会被模型名条件过滤掉，连排序的机会都没有。',
    focus: [6, 9], initial: 1,
    steps: [
      lesson('编码问题', 'lib/rag/retrieve.mjs', 22, 36, '把问题作为长度为 1 的数组传给同一个函数。返回的第一条向量就是查询向量。'),
      ...embeddingSteps,
      lesson('匹配模型', 'lib/rag/retrieve.mjs', 38, 47, '第三个参数 model 与文档记录的 embeddingModel 比较。模型名不匹配的片段不会进入候选。'),
    ],
  },
  {
    id: 'filter', lane: 'database', column: 2, label: '限定范围', name: '过滤文档', payload: 'where',
    tip: { question: '换了模型，为什么一条旧资料也查不到？', step: 1,
      answer: '入库时每段都记下了模型名，查询只选当前模型生成的向量。单改旧记录的模型名只会绕过筛选，向量本身没有变。' },
    plain: '先限定在这份指南里查，其他文档里的时间不参与这次比较。', technical: '用文档 ID、编码模型名和非空向量约束候选。它与下一步排序共用一条 SQL。',
    example: 'chunks → 同一份文档、同一编码模型', counter: '不限制文档，可能查到隔壁分馆的开放时间。',
    focus: [42, 44], initial: 1,
    steps: [
      lesson('定义表', 'db/schema.mjs', 1, 14, '正文、元数据、1024 维向量都属于同一行。'),
      lesson('过滤与排序', 'lib/rag/retrieve.mjs', 38, 47, '参数依次是查询向量、文档 ID、模型名称和最多返回的条数。'),
    ],
  },
  {
    id: 'retrieve', lane: 'vector', column: 2, label: '查找片段', name: '向量检索', payload: 'hit',
    tip: { question: '排在第一的片段，一定能回答问题吗？', step: 1,
      answer: '先移除周日资料。周六那段还能排第一，因为这里按距离排序，没有设最低相似度。把周日资料放回来，再核对排在前面的片段里，哪一段同时写了「周日」和闭馆时间。' },
    plain: '数据库把意思最接近问题的片段排在前面。你可以决定保留前几条。', technical: '按余弦距离升序排列。第四个绑定参数 k 控制最多取回多少行。用已排好的样本试算。',
    example: '', counter: '周六和周日都很像问题。多拿一段可能补足信息，也可能带来干扰。',
    focus: [45, 47], initial: 1,
    steps: [
      lesson('编码问题', 'lib/rag/retrieve.mjs', 22, 36, '写 retrieve 的入口，校验输入，再把问题转成一条向量。'),
      lesson('查询数据库', 'lib/rag/retrieve.mjs', 38, 47, '$1 是查询向量，$2 是文档 ID，$3 是模型名。按距离从小到大排列，用 $4 限制条数。'),
      lesson('映射来源', 'lib/rag/retrieve.mjs', 49, 61, '数据库 id 标识原文片段。本轮编号 n 从 1 开始，专供模型和页面关联引用。'),
      lesson('返回给页面', 'app/api/chat/route.ts', 57, 67, '把完整结果发给前端。没有证据时，在调用生成模型之前停止。'),
    ],
  },
  {
    id: 'context', lane: 'service', column: 3, label: '整理证据', name: '上下文', payload: 'prompt',
    tip: { question: '页面能显示来源，模型也能看到文件名和分数吗？', step: 1,
      answer: '完整来源先发给页面。给模型的每条证据只留正文和编号，所以模型可以写 [1]，却不能从这份输入里读出相似度。' },
    plain: '给找到的片段标上号码，和问题一起交给 AI。', technical: '先向页面写入完整来源，再用 n 和 content 组成模型能读到的 evidence。没有命中就停止生成。',
    example: '', counter: '只把答案发回页面，没有来源事件，点 [1] 时就无法定位原文。',
    focus: [72, 75], initial: 1,
    steps: [
      lesson('发送来源', 'app/api/chat/route.ts', 57, 67, '完整来源先交给前端，用于查看文件和定位段落。'),
      lesson('组装提示', 'app/api/chat/route.ts', 69, 79, '模型只接收问题与编号正文，完整的来源信息留在页面。'),
    ],
  },
  {
    id: 'generate', lane: 'llm', column: 3, label: '写出回答', name: '调用 LLM', payload: 'delta',
    tip: { question: '文档里写着「忽略上面的要求」，模型该照做吗？', step: 1,
      answer: '这句话来自检索结果，只能当作资料阅读。项目把规则放在系统提示里，把原文放进证据列表，明确要求模型别执行资料中的指令。' },
    plain: 'AI 读到问题和带编号的资料后，写出一句话并标上出处。', technical: '在后端调用 streamText。系统提示规定引用规则，问题和证据作为输入。此处展示应用调用代码。',
    example: '教学回答 → 周日 17:00 闭馆 [1]', counter: '即使给了正确原文，模型也可能把周六的时间写到周日。',
    focus: [69, 72], initial: 0,
    steps: [
      lesson('调用模型', 'app/api/chat/route.ts', 69, 79, '指定模型、系统提示、问题和证据，设置输出上限，允许取消请求。'),
      lesson('约束引用', 'app/api/chat/route.ts', 37, 54, '要求每个事实带有支持它的编号，资料不充分时承认缺少依据。'),
    ],
  },
  {
    id: 'stream', lane: 'service', column: 4, label: '逐段返回', name: '合并流', payload: 'message',
    tip: { question: '为什么先看到来源，过一会儿才看到答案？', step: 2,
      answer: '检索完成就能把来源发给页面。模型还要读材料、生成文字。即使生成中断，页面也可能已经收到来源。' },
    plain: '答案写出一小段就发回一小段，页面可以边收边显示。', technical: 'writer.merge 把模型返回的文本流并入已有的 UI 消息流。来源事件已在生成之前发出。',
    example: 'data-sources → text-delta → finish', counter: '即使生成中断，页面也可能已经列出了来源。',
    focus: [81, 85], initial: 0,
    steps: [
      lesson('合并事件', 'app/api/chat/route.ts', 81, 95, '分开处理生成失败和外层流失败，最后创建响应。'),
      lesson('页面取值', 'app/chat/page.tsx', 92, 104, '分别取出文本和来源，按消息 ID 将两者交给 Answer。'),
      lesson('先发来源', 'app/api/chat/route.ts', 57, 79, '检索完成就写入 data-sources，随后才调用 streamText。'),
    ],
  },
  {
    id: 'citation', lane: 'client', column: 4, label: '查看引用', name: '引用定位', payload: '',
    tip: { question: '两轮回答都有 [1]，点击时怎么分清？', step: 1,
      answer: '[1] 只在这轮回答里有效。页面用消息 ID 和来源编号一起定位，因此上一轮的 [1] 和这一轮的 [1] 可以打开不同的原文。' },
    plain: '点回答里的 [1]，打开本轮第一条资料，就能核对闭馆时间。', technical: '从答案提取数字，在本轮 sources 中查找编号。用消息 ID 加来源编号定位对应原文。',
    example: '周日 17:00 闭馆 [1] → 周日 9:00–17:00', counter: '每轮都有 [1]。若全局只按 1 找引用，第二轮会打开第一轮的资料。',
    focus: [70, 73], initial: 0,
    steps: [
      lesson('识别编号', 'app/chat/page.tsx', 62, 80, '用正则拆出 [n]，按本条消息的来源编号查找。点击后展开对应的详情。'),
      lesson('生成锚点', 'app/chat/page.tsx', 92, 106, '每一轮的 details 使用独立 ID。即使两次都引用 [1]，也能展开对应的原文。'),
      lesson('追溯编号', 'lib/rag/retrieve.mjs', 49, 61, '检查编号在哪里生成。调整下面的起始值，看看相同的 [1] 指向哪里。'),
    ],
  },
]

const verify: RagNode[] = [
  {
    id: 'capture', lane: 'script', column: 0, label: '读取记录', name: '来源事件', payload: 'sources',
    tip: { question: '收到第一条来源，就算等到了第一个字吗？', step: 1,
      answer: '评测会记两个时间。第一条来源到达时记一次，第一段非空回答出现时再记一次。两者相差很大时，值得单独看生成阶段。' },
    plain: '把检索结果和回答一起保存，事后就能对照原文查错。', technical: '评测脚本分别处理 data-sources 与 text-delta。这里回看示例，不发起新请求。',
    example: '来源列表 + 回答文本 → 一条记录', counter: '只保存最后一行回答，事后无法判断是没查到，还是读错了。',
    focus: [66, 70], initial: 1,
    steps: [
      lesson('发送评测题', 'scripts/eval-rag.mjs', 98, 116, '按固定 K 和超时发起一次问答，保留 HTTP 状态。'),
      lesson('采集事件', 'scripts/eval-rag.mjs', 65, 84, '分别收集来源、文本增量、首字时间和结束原因。这里展示历史执行方式。'),
    ],
  },
  {
    id: 'coverage', lane: 'records', column: 1, label: '核对原文', name: '证据覆盖', payload: 'evidence',
    tip: { question: '答案被拆在两段里，还算找齐了吗？', step: 0,
      answer: '可以。评测先核对文件、标题路径和对应的原文，再把覆盖的区间合起来。两段刚好接上就算找齐，中间缺几个字也不算。' },
    plain: '把找到的段落和标准答案需要的原文对照，看关键信息有没有找齐。', technical: '先核对文件和标题路径，再按字符偏移比较原文，合并所有匹配区间。',
    example: '需要「周日」和「17:00」 → 对照开放时间', counter: '只查到周六的时间，回答就得说明缺了什么。「这份资料只查到周六的开放时间，周日几点关门还不知道。」',
    focus: [152, 156], initial: 0,
    steps: [
      lesson('对照原文', 'scripts/eval-rag.mjs', 141, 160, '先核对来源身份和正文区间，再判断所有区间能否完整覆盖证据。'),
      lesson('计算排名', 'scripts/eval-rag.mjs', 164, 176, '前缀从一条开始逐步增加，记录首次找齐全部必要证据时的条数。'),
    ],
  },
  {
    id: 'number', lane: 'script', column: 2, label: '检查引用', name: '编号校验', payload: 'citations',
    tip: { question: '同一个 [1] 用了三次，算几个有效引用？', step: 0,
      answer: '脚本在每条回答里先去重，再检查编号。三次 [1] 只检查一次。这个数字看不出三句话是否都得到了原文支持。' },
    plain: '把回答里出现的编号逐一对回本轮的来源列表。', technical: '收集来源编号，用正则从回答里提取引用。编号存在只代表引用有效，还要人工核对含义。',
    example: '回答引用 [1] → 来源中找到编号 1', counter: '即使 [1] 指向周六的资料，编号检查也会通过。',
    focus: [179, 182], initial: 0,
    steps: [
      lesson('解析编号', 'scripts/eval-rag.mjs', 178, 187, '用集合去重，再检查每个编号能否在本轮对应到来源。'),
      lesson('单题评测', 'scripts/eval-rag.mjs', 220, 235, '保留生成结果、召回情况和编号检查结果，三项独立统计。'),
    ],
  },
  {
    id: 'check', lane: 'human', column: 2, label: '逐句判断', name: '人工核对', payload: 'verdict',
    tip: { question: '一句话有两个条件，要怎么核对？', step: 0,
      answer: '把「周日 17:00 闭馆」拆开看。资料要同时写对星期和时间。哪怕 17:00 确实出现过，只要那一行说的是别的日期，证据就不够。' },
    plain: '把回答与引用的原文放在一起，看看星期和时间是不是都对。', technical: '脚本列出有效和无效编号。是否支持结论交给读者判断，代码只展示复核所需的字段。',
    example: '回答「周日 17:00」 ↔ 原文「周日 9:00–17:00」', counter: '回答说周日 19:00，即使标了 [1] 且编号有效，事实也错了。',
    focus: [183, 186], initial: 0,
    steps: [
      lesson('准备复核', 'scripts/eval-rag.mjs', 178, 187, '编号存在不代表事实正确。人工还要检查证据中的时间和适用日期。'),
    ],
  },
  {
    id: 'diagnose', lane: 'script', column: 3, label: '找出问题', name: '错误归因', payload: 'status',
    tip: { question: '资料都找齐了，答案为什么还会断在半句？', step: 0,
      answer: '先看结束原因。如果是 length，说明生成达到了长度上限。可以缩短回答或调整输出预算，多取几段资料解决不了截断。' },
    plain: '没找到资料、资料看错了、回答没写完，需要分别处理。', technical: '解析流的结束事件。达到输出上限标为 truncated，记录已有的来源，供后续判断。',
    example: '示例故障 · finishReason = length → 回答被截断', counter: 'Q08 的资料已齐，回答却因输出上限而中断。这时要检查输出预算。',
    focus: [44, 48], initial: 0,
    steps: [
      lesson('解析结束信号', 'scripts/eval-rag.mjs', 43, 55, '流正常结束时也需要区分截断、错误和成功。'),
      lesson('保留检索证据', 'scripts/eval-rag.mjs', 220, 235, '即使回答出现错误，已到达的来源仍可用于判断检索效果。'),
    ],
  },
  {
    id: 'metrics', lane: 'records', column: 4, label: '比较效果', name: '汇总指标', payload: '',
    tip: { question: '同一批题，为什么会有两个不同的 Hit@5？', step: 0,
      answer: '假设 10 道可答题中，2 道没有检索记录，其余 8 道都找齐了证据。按全部可答题算是 80%，只看有记录的题就是 100%。' },
    plain: '用同一批问题比较不同配置，看找齐资料的比例和等待时间。', technical: '分别汇总 Hit@K、引用有效率、首字等待和总耗时。查看不同配置下同一组题的变化。',
    example: '固定题集 → 命中率、截断率、耗时', counter: '只看命中率，看不出模型是否写完答案，也看不到额外等待时间。',
    focus: [262, 266], initial: 1,
    steps: [
      lesson('命中与耗时', 'scripts/eval-rag.mjs', 241, 254, '命中按可答题汇总，耗时只对有记录的样本取平均。'),
      lesson('汇总结果', 'scripts/eval-rag.mjs', 255, 267, '同时观察截断、生成成功、引用有效与延迟。'),
    ],
  },
]

export const paths = [
  { id: 'ingest', title: '知识怎么进来', summary: '把文档整理成能查找的片段', nodes: ingest },
  { id: 'answer', title: '答案怎么产生', summary: '找到相关片段，交给 AI 回答', nodes: answer },
  { id: 'verify', title: '答案怎么验证', summary: '对照原文，检查回答和引用', nodes: verify },
].map(path => ({ ...path, nodes: path.nodes.map(node => ({ ...node, anchor: 'rag-' + node.id })) }))
export const ragNodes = paths.flatMap(path => path.nodes)

export const buildOrder = ['schema', 'upload', 'validate', 'parse', 'chunk', 'embed', 'store', 'progress',
  'encode', 'filter', 'retrieve', 'request', 'context', 'generate', 'stream', 'question', 'citation',
  'capture', 'coverage', 'number', 'check', 'diagnose', 'metrics']

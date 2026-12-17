export const ragHelpPath = '/api/articles/rag/help'
export const ragPath = '/posts/ai/rag-knowledge-base/'
export const revision = 'd5aeaf5'
export type LessonStep = { label: string; file: string; start: number; end: number; why: string }
export type RagNode = {
  id: string; lane: string; column: number; label: string; name: string; payload: string
  plain: string; technical: string; example: string; counter: string
  focus: [number, number]; initial: number; steps: LessonStep[]
}

function lesson(label: string, file: string, start: number, end: number, why: string): LessonStep {
  return { label, file, start, end, why }
}

const ingest: RagNode[] = [
  {
    id: 'upload', lane: 'client', column: 0, label: '选择文档', name: 'FormData', payload: 'form',
    plain: '把分散的资料交给问答系统，先从一份指南开始。', technical: '选中文件后，用 FormData 的 file 字段上传。请求体保留原始文件。',
    example: '图书馆指南.md → /api/upload', counter: '只传文件名，服务端拿不到正文。',
    focus: [35, 37], initial: 0,
    steps: [
      lesson('上传文件', 'app/upload/page.tsx', 35, 42, '把文件放进表单。先检查 HTTP 状态，再开始消费进度流。'),
      lesson('接收文件', 'app/api/upload/route.ts', 12, 26, '路由取出 file，检查体积和扩展名，拒绝空文件。'),
    ],
  },
  {
    id: 'validate', lane: 'service', column: 0, label: '检查文件', name: '校验上传', payload: 'file',
    plain: '后端先确认收到的是一份能处理的文件。', technical: '解析 multipart 表单，检查文件类型、空文件、大小与扩展名。通过后才进入解析。',
    example: 'Markdown · 小于 10 MiB → 接受', counter: '空文件会收到 400。超过 10 MiB 则返回 413。',
    focus: [13, 16], initial: 0,
    steps: [
      lesson('检查参数', 'app/api/upload/route.ts', 12, 26, '只接受非空 Markdown 和 PDF。只取基础文件名，避免用户提供目录。'),
      lesson('启动任务', 'app/api/upload/route.ts', 42, 51, '文件临时落盘，调用 ingestFile，传入进度回调和取消信号。'),
    ],
  },
  {
    id: 'parse', lane: 'service', column: 1, label: '文档解析', name: '解析标题', payload: 'sections',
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
    plain: '长文档按内容分段，每段都带上原来的位置。', technical: '按 token 计数分块，预算为 512，相邻块最多回带 64 个 token。受保护的表格保持完整。',
    example: '开放时间 · 周日 9:00–17:00 → 片段 A', counter: '只按字数切，可能把「周日」和「17:00」分在两段。',
    focus: [52, 56], initial: 0,
    steps: [
      lesson('计算预算', 'lib/ingest/pipeline.mjs', 43, 56, 'tokenizer 负责计数，实际切分函数接收预算和重叠上限。'),
      lesson('保护表格', 'scripts/chunk-document.mjs', 54, 67, '受保护的块直接保留，其余正文进入 splitPlain。'),
      lesson('组合片段', 'scripts/chunk-document.mjs', 69, 87, '按范围累积小段，在预算内组成一个完整片段。'),
      lesson('处理重叠', 'scripts/chunk-document.mjs', 94, 114, '从上个片段末尾回带上下文。不能超过 64 个 token，也不能超过当前块剩余空间。'),
    ],
  },
  {
    id: 'embed', lane: 'encoder', column: 2, label: '转成向量', name: '批量编码', payload: 'embeddings',
    plain: '把每段话变成一串数字，方便以后拿问题来比较。', technical: '分批取出 content，调用 embedBatch。第 i 个向量写回同批第 i 个片段。',
    example: '一批段落 → 每段 1024 个数', counter: '向量数量对得上，顺序乱了也会给原文配错向量。',
    focus: [142, 147], initial: 0,
    steps: [
      lesson('生成批次', 'lib/ingest/pipeline.mjs', 138, 149, '将正文依次发出，再按相同下标写回每一行。'),
      lesson('调用模型', 'lib/rag/embedding.mjs', 20, 32, '发送文本数组，校验向量条数与文本条数一致。'),
      lesson('检查结果', 'lib/rag/embedding.mjs', 33, 41, '逐个向量检查维数、非有限值和全零情况。'),
    ],
  },
  {
    id: 'store', lane: 'database', column: 3, label: '保存原文', name: '写入数据', payload: 'embedding',
    plain: '同一行放正文、出处和向量，这样找到向量时就能取到原文。', technical: '先在事务中删除旧版本，再分批插入。全部成功后提交，抛错则回滚。',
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
    plain: '同一条记录里有一列专门放向量。查询时数据库就能比较它们。', technical: '在 chunks 表声明 vector 列。余弦距离对应 vector_cosine_ops。这里展示表定义，上一节点的 INSERT 同时写入此列。',
    example: 'chunks.embedding → vector(1024)', counter: '更换到 768 维模型时，原来的 1024 维列无法直接接收结果。',
    focus: [7, 10], initial: 0,
    steps: [
      lesson('定义表和索引', 'db/schema.mjs', 1, 14, '创建向量列，维度与 bge-m3 输出对应。这里声明余弦索引，实际是否使用要看查询计划。'),
      lesson('批量写入', 'lib/ingest/pipeline.mjs', 106, 117, '向量序列化后用 ::vector 转换，元数据转为 jsonb。'),
    ],
  },
  {
    id: 'progress', lane: 'client', column: 4, label: '显示进度', name: '进度事件', payload: '',
    plain: '文件传完还要等待处理。等保存成功，页面才显示完成。', technical: '读取响应流并逐帧解析进度。stage 为 error 时中止，done 才表示成功。',
    example: '上传 → 编码 → 保存 → 完成', counter: '网络连接关闭不代表写入成功，还要确认收到了 done。',
    focus: [57, 60], initial: 0,
    steps: [
      lesson('接收事件', 'app/upload/page.tsx', 44, 63, '先将字节流解码，攒满一个事件再解析 JSON。只有收到 done 事件才算成功。'),
      lesson('完成写入', 'lib/ingest/pipeline.mjs', 151, 155, '提交结束才报告 done，返回文档标识和块数。'),
    ],
  },
]

const answer: RagNode[] = [
  {
    id: 'question', lane: 'client', column: 0, label: '提交问题', name: '发送请求', payload: 'question',
    plain: '把你写下的问题交给后端。这个示例每次只发送最后一个问题。', technical: 'DefaultChatTransport 从最后一条用户消息中拼接文本，校验后发给 /api/chat。原页面只传 question。',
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
    plain: '用和资料相同的方法把问题转成数字，方便比较意思。', technical: 'embedBatch 接受数组。只有一个问题，也要把它放进 texts，再取出返回的第一条向量。',
    example: '“周日几点关门” → 1024 个数', counter: '两套模型都输出 1024 维，也可能把意思相近的句子放在完全不同的位置。',
    focus: [31, 36], initial: 0,
    steps: [
      lesson('编码问题', 'lib/rag/retrieve.mjs', 22, 36, '验证输入后，把一个问题装进数组，得到和文档同一空间的向量。'),
      lesson('调用模型', 'lib/rag/embedding.mjs', 20, 32, '请求本地 Embedding 服务，明确禁止静默截断输入。'),
      lesson('校验维度', 'lib/rag/embedding.mjs', 33, 41, '写入与查询共用这一套输出校验。'),
    ],
  },
  {
    id: 'filter', lane: 'database', column: 2, label: '限定范围', name: '过滤文档', payload: 'where',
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
    plain: 'AI 读到问题和带编号的资料后，写出一句话并标上出处。', technical: '在后端调用 streamText。系统提示规定引用规则，问题和证据作为输入。此处展示应用调用代码。',
    example: '教学回答 → 周日 17:00 闭馆 [1]', counter: '即使给了正确原文，模型也可能把周六的时间写到周日。',
    focus: [69, 72], initial: 0,
    steps: [
      lesson('调用模型', 'app/api/chat/route.ts', 69, 79, '指定模型、系统提示、问题和证据，设置输出上限，允许取消请求。'),
      lesson('约束引用', 'app/api/chat/route.ts', 37, 49, '要求每个事实带有支持它的编号，资料不充分时承认缺少依据。'),
    ],
  },
  {
    id: 'stream', lane: 'service', column: 4, label: '逐段返回', name: '合并流', payload: 'message',
    plain: '答案写出一小段就发回一小段，页面可以边收边显示。', technical: 'writer.merge 把模型返回的文本流并入已有的 UI 消息流。来源事件已在生成之前发出。',
    example: 'data-sources → text-delta → finish', counter: '已经看到来源，生成仍可能中断。收到了来源不能当作整次问答成功。',
    focus: [81, 85], initial: 0,
    steps: [
      lesson('合并事件', 'app/api/chat/route.ts', 81, 95, '分开处理生成失败和外层流失败，最后创建响应。'),
      lesson('页面取值', 'app/chat/page.tsx', 92, 104, '分别取出文本和来源，按消息 ID 将两者交给 Answer。'),
    ],
  },
  {
    id: 'citation', lane: 'client', column: 4, label: '查看引用', name: '引用定位', payload: '',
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
    plain: '保存当时收到了哪些资料、写出了哪些文字，后面可以反复检查。', technical: '评测脚本分别处理 data-sources 与 text-delta。这里回看示例，不发起新请求。',
    example: '来源列表 + 回答文本 → 一条记录', counter: '只保存最后一行回答，事后无法判断是没查到，还是读错了。',
    focus: [66, 70], initial: 1,
    steps: [
      lesson('发送评测题', 'scripts/eval-rag.mjs', 98, 116, '按固定 K 和超时发起一次问答，保留 HTTP 状态。'),
      lesson('采集事件', 'scripts/eval-rag.mjs', 65, 84, '分别收集来源、文本增量、首字时间和结束原因。这里展示历史执行方式。'),
    ],
  },
  {
    id: 'coverage', lane: 'records', column: 1, label: '核对原文', name: '证据覆盖', payload: 'evidence',
    plain: '把找到的段落和标准答案需要的原文对照，看关键信息有没有找齐。', technical: '先核对文件和标题路径，再按字符偏移比较原文，合并所有匹配区间。',
    example: '需要「周日」和「17:00」 → 对照开放时间', counter: '找到 17:00 却没有周日，仍然缺少适用日期。',
    focus: [152, 156], initial: 0,
    steps: [
      lesson('对照原文', 'scripts/eval-rag.mjs', 141, 160, '先核对来源身份和正文区间，再判断所有区间能否完整覆盖证据。'),
      lesson('计算排名', 'scripts/eval-rag.mjs', 164, 176, '前缀从一条开始逐步增加，记录首次找齐全部必要证据时的条数。'),
    ],
  },
  {
    id: 'number', lane: 'script', column: 2, label: '检查引用', name: '编号校验', payload: 'citations',
    plain: '检查回答用了哪些编号，每个编号都能打开一条资料吗？', technical: '收集来源编号，用正则从回答里提取引用。编号存在只代表引用有效，还要人工核对含义。',
    example: '回答引用 [1] → 来源中找到编号 1', counter: '编号可以打开，打开后却是周六，程序仍然会认为该编号存在。',
    focus: [179, 182], initial: 0,
    steps: [
      lesson('解析编号', 'scripts/eval-rag.mjs', 178, 187, '用集合去重，再检查每个编号能否在本轮对应到来源。'),
      lesson('单题评测', 'scripts/eval-rag.mjs', 220, 235, '保留生成结果、召回情况和编号检查结果，三项独立统计。'),
    ],
  },
  {
    id: 'check', lane: 'human', column: 2, label: '逐句判断', name: '人工核对', payload: 'verdict',
    plain: '把回答与引用的原文放在一起，看看星期和时间是不是都对。', technical: '脚本列出有效和无效编号。是否支持结论交给读者判断，代码只展示复核所需的字段。',
    example: '回答「周日 17:00」 ↔ 原文「周日 9:00–17:00」', counter: '回答说周日 19:00，即使标了 [1] 且编号有效，事实也错了。',
    focus: [183, 186], initial: 0,
    steps: [
      lesson('准备复核', 'scripts/eval-rag.mjs', 178, 187, '编号存在不代表事实正确。人工还要检查证据中的时间和适用日期。'),
    ],
  },
  {
    id: 'diagnose', lane: 'script', column: 3, label: '找出问题', name: '错误归因', payload: 'status',
    plain: '没找到资料、资料看错了、回答没写完，需要分别处理。', technical: '解析流的结束事件。达到输出上限标为 truncated，记录已有的来源，供后续判断。',
    example: '示例故障 · finishReason = length → 回答被截断', counter: 'Q08 的资料已齐，回答却因输出上限而中断。继续多取几段解决不了它。',
    focus: [44, 48], initial: 0,
    steps: [
      lesson('解析结束信号', 'scripts/eval-rag.mjs', 43, 55, '流正常结束时也需要区分截断、错误和成功。'),
      lesson('保留检索证据', 'scripts/eval-rag.mjs', 220, 235, '即使回答出现错误，已到达的来源仍可用于判断检索效果。'),
    ],
  },
  {
    id: 'metrics', lane: 'records', column: 4, label: '比较效果', name: '汇总指标', payload: '',
    plain: '换一批问题，再看找齐资料的比例和等待时间。', technical: '分别汇总 Hit@K、引用有效率、首字等待和总耗时。查看不同配置下同一组题的变化。',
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
]
export const ragNodes = paths.flatMap(path => path.nodes)

export const buildOrder = ['schema', 'upload', 'validate', 'parse', 'chunk', 'embed', 'store', 'progress',
  'encode', 'filter', 'retrieve', 'request', 'context', 'generate', 'stream', 'question', 'citation',
  'capture', 'coverage', 'number', 'check', 'diagnose', 'metrics']

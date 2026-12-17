import { createHash, randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';


function emptyResult() {
  return {
    status: 'interrupted', finishReason: null, error: null, answer: '', sources: [],
    metrics: { sourcesMs: null, ttftMs: null, totalMs: null, deltaCount: 0 },
  };
}

function fail(result, status, error) {
  result.status = status;
  result.error = error instanceof Error ? error.message : String(error);
  return result;
}

// 一次 read 可能跨多个事件，也可能只包含一个汉字的部分字节。
export async function parseSSE(stream, startedAt = performance.now(), signal) {
  const result = emptyResult();
  const { metrics } = result;
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  let finished = false;
  let eof = false;

  try {
    while (!eof) {
      const { value, done } = await reader.read();
      eof = done;
      buffer += decoder.decode(value, { stream: !done });

      // 只消费空行分隔的完整事件，尾部半包留给下一轮。
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop();
      for (const frame of frames) {
        const lines = frame.split(/\r?\n/).filter(line => line.startsWith('data:'));
        if (!lines.length) continue;
        const data = lines.map(line => line.slice(5).replace(/^ /, '')).join('\n');
        if (data.trim() === '[DONE]') {
          if (!finished) return fail(result, 'interrupted', '缺少 finish 事件');
          // SSE 正常结束也可能是模型达到输出上限，保留检索结果供归因。
          if (result.finishReason === 'length') return fail(result, 'truncated', '模型达到输出长度上限');
          if (['error', 'content-filter'].includes(result.finishReason)) {
            return fail(result, 'stream_error', result.finishReason);
          }
          if (metrics.sourcesMs === null || !result.sources.length || !result.answer.trim()) {
            return fail(result, 'stream_error', '缺少有效来源或回答');
          }
          result.status = 'success';
          return result;
        }

        let event;
        try {
          event = JSON.parse(data);
        } catch {
          return fail(result, 'stream_error', 'SSE 事件 JSON 无效');
        }
        if (typeof event?.type !== 'string') return fail(result, 'stream_error', '缺少事件类型');
        switch (event.type) {
          case 'data-sources':
            if (!Array.isArray(event.data)) return fail(result, 'stream_error', '来源格式错误');
            metrics.sourcesMs ??= performance.now() - startedAt;
            result.sources = event.data;
            break;
          case 'text-delta':
            if (typeof event.delta !== 'string') return fail(result, 'stream_error', '文本增量格式错误');
            result.answer += event.delta;
            metrics.deltaCount++;
            if (event.delta.trim()) metrics.ttftMs ??= performance.now() - startedAt;
            break;
          case 'error':
            return fail(result, 'stream_error', event.errorText || '流内错误');
          case 'abort':
            return fail(result, 'interrupted', '服务端中止生成');
          case 'finish':
            finished = true;
            result.finishReason = event.finishReason ?? null;
            break;
        }
      }
    }
    return fail(result, 'interrupted', '流结束前未收到 [DONE]');
  } catch (error) {
    return fail(result, signal?.aborted ? 'timeout' : 'interrupted', error);
  } finally {
    metrics.totalMs = performance.now() - startedAt;
    if (!eof) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function askQuestion(question, {
  k = 5, timeoutMs = 120_000,
  url = process.env.RAG_CHAT_URL || 'http://localhost:3000/api/chat',
} = {}) {
  const startedAt = performance.now();
  const signal = AbortSignal.timeout(timeoutMs);
  const result = { question, httpStatus: null, ...emptyResult() };
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, k }),
      signal,
    });
    result.httpStatus = response.status;
    if (!response.ok) {
      return fail(result, 'http_error', (await response.text()) || 'HTTP ' + response.status);
    }
    if (!response.body) return fail(result, 'interrupted', '响应体为空');
    if (!response.headers.get('content-type')?.includes('text/event-stream')) {
      await response.body.cancel();
      return fail(result, 'stream_error', '响应格式不是 SSE');
    }
    return Object.assign(result, await parseSSE(response.body, startedAt, signal));
  } catch (error) {
    return fail(result, signal.aborted ? 'timeout' : 'network_error', error);
  } finally {
    result.metrics.totalMs ??= performance.now() - startedAt;
  }
}

// 下标与入库时一致，使用 UTF-16 的 [start, end)。排序和合并都不改原始候选。
export function mergeIntervals(intervals) {
  const merged = [];
  for (const { start, end } of [...intervals].sort((a, b) => a.start - b.start)) {
    if (start >= end) continue;
    const last = merged.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else merged.push({ start, end });
  }
  return merged;
}

export function isEvidenceCovered(evidence, sources, document) {
  const { start, end, text, headingPath } = evidence;
  if (end <= start || text.length !== end - start) throw new Error('标准证据偏移与正文不符');
  const matching = [];
  for (const source of sources) {
    if (source.sourceFile !== document.sourceFile) continue;
    if (source.headingPath?.length !== headingPath.length ||
        !headingPath.every((title, i) => title === source.headingPath[i])) continue;
    if (typeof source.content !== 'string' || source.content.length !== source.end - source.start) continue;

    // 把交集的绝对偏移分别转换到候选和标准证据内部，再核对正文。
    const left = Math.max(start, source.start);
    const right = Math.min(end, source.end);
    if (left >= right) continue;
    const actual = source.content.slice(left - source.start, right - source.start);
    if (actual === text.slice(left - start, right - start)) {
      matching.push({ start: left, end: right });
    }
  }
  return mergeIntervals(matching).some(range => range.start === start && range.end === end);
}

// sources 按接口返回的排名排列。rank 为所有必要证据第一次齐备的前缀长度。
export function evaluateRetrieval(question, sources, document) {
  const { expectedEvidence, shouldRefuse } = question;
  const expectedCount = expectedEvidence.length;
  if (shouldRefuse) return { hit: null, rank: null, expectedCount: 0, coveredCount: 0 };
  if (!expectedCount) throw new Error('文档内问题缺少标准证据');
  let coveredCount = 0;
  for (let rank = 1; rank <= sources.length; rank++) {
    const prefix = sources.slice(0, rank);
    coveredCount = expectedEvidence.filter(e => isEvidenceCovered(e, prefix, document)).length;
    if (coveredCount === expectedCount) return { hit: true, rank, expectedCount, coveredCount };
  }
  return { hit: false, rank: null, expectedCount, coveredCount };
}

// 仅检查编号是否存在，引用是否支持结论需要另行核对。
export function extractCitations(answer, sources) {
  const ids = new Set(sources.map(source => source.n));
  const citations = [...new Set(Array.from(answer.matchAll(/\[(\d+)\]/g), match => Number(match[1])))];
  return {
    citations,
    validCitations: citations.filter(n => ids.has(n)),
    invalidCitations: citations.filter(n => !ids.has(n)),
  };
}

const hash = value => createHash('sha256').update(value).digest('hex');
const now = () => new Date().toISOString();

// 只保存可复现评测的配置，不保存环境文件、密钥或服务地址。
async function readConfig(dataset, raw) {
  const { document, topK } = dataset;
  if (process.env.RAG_DOC_ID !== document.docId || !process.env.CHAT_MODEL) {
    throw new Error('请加载 .env.local 并检查 RAG_DOC_ID 和 CHAT_MODEL');
  }
  const read = path => readFile(new URL(path, import.meta.url), 'utf8');
  const route = await read('../app/api/chat/route.ts');
  const pipeline = await read('../lib/ingest/pipeline.mjs');
  const prompt = route.match(/const systemPrompt\s*=\s*\x60([^\x60]+)\x60/)?.[1];
  if (!prompt) throw new Error('无法读取 systemPrompt');
  function numeric(source, key) {
    const value = source.match(new RegExp('\\b' + key + ':\\s*(\\d+(?:\\.\\d+)?)\\s*,'))?.[1];
    if (!value) throw new Error('无法读取配置 ' + key);
    return Number(value);
  }
  return {
    docId: document.docId, documentVersion: document.version, documentSha256: document.sha256,
    datasetSha256: hash(raw), promptSha256: hash(prompt), routeSha256: hash(route),
    retrievalSha256: hash(await read('../lib/rag/retrieve.mjs')),
    endpointSha256: hash(process.env.RAG_CHAT_URL || 'http://localhost:3000/api/chat'),
    embeddingModel: process.env.OLLAMA_EMBED_MODEL || 'bge-m3', chatModel: process.env.CHAT_MODEL,
    topK, chunkSize: numeric(pipeline, 'maxTokens'), overlap: numeric(pipeline, 'overlap'),
    temperature: numeric(route, 'temperature'), maxOutputTokens: numeric(route, 'maxOutputTokens'),
    timeoutMs: 120_000,
  };
}

export async function evaluateQuestion(item, dataset, config, ask = askQuestion) {
  let response = { ...emptyResult(), httpStatus: null };
  let retrieval = null;
  let refs = extractCitations('', []);
  try {
    response = await ask(item.question, { k: config.topK, timeoutMs: config.timeoutMs });
    // 没收到来源时无法判断检索；已收到空数组则是可观测的未命中。
    if (response.metrics.sourcesMs !== null || response.sources.length || item.shouldRefuse) {
      retrieval = evaluateRetrieval(item, response.sources, dataset.document);
    }
    refs = extractCitations(response.answer, response.sources);
  } catch (error) {
    fail(response, 'evaluation_error', error);
  }
  return { ...item, ...response, retrieval, ...refs };
}

function ratio(count, total) {
  return { count, total, rate: total ? count / total : null };
}

export function summarizeResults(results, totalQuestions) {
  const attemptedCount = results.length;
  const countStatus = status => results.filter(r => r.status === status).length;
  const successCount = countStatus('success');
  const eligible = results.filter(r => !r.shouldRefuse);
  const observed = eligible.filter(r => typeof r.retrieval?.hit === 'boolean');
  const hitAt = (k, rows = eligible) => ratio(
    rows.filter(r => r.retrieval?.hit && r.retrieval.rank <= k).length, rows.length,
  );
  function average(key) {
    const values = results.map(r => r.metrics[key]).filter(Number.isFinite);
    const count = values.length;
    return { count, mean: count ? values.reduce((a, b) => a + b, 0) / count : null };
  }
  const valid = results.reduce((n, r) => n + r.validCitations.length, 0);
  const invalid = results.reduce((n, r) => n + r.invalidCitations.length, 0);
  return {
    totalQuestions, attemptedCount, successCount, failedCount: attemptedCount - successCount,
    timeoutCount: countStatus('timeout'), truncatedCount: countStatus('truncated'),
    successRate: ratio(successCount, attemptedCount),
    truncatedRate: ratio(countStatus('truncated'), attemptedCount),
    hitAt1: hitAt(1), hitAt3: hitAt(3), hitAt5: hitAt(5), observedHitAt5: hitAt(5, observed),
    citedAnswers: results.filter(r => r.citations.length).length,
    answersWithInvalidCitations: results.filter(r => r.invalidCitations.length).length,
    validCitations: valid, invalidCitations: invalid, citationValidity: ratio(valid, valid + invalid),
    avgSourcesMs: average('sourcesMs'), avgTtftMs: average('ttftMs'), avgTotalMs: average('totalMs'),
  };
}

// 首次以硬链接独占创建，避免 --all 覆盖既有基线。之后同目录原子替换。
export async function saveResults(file, snapshot, initial = false) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  await mkdir(dirname(file), { recursive: true });
  try {
    await writeFile(tmp, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx', flush: true });
    if (initial) await link(tmp, file);
    else await rename(tmp, file);
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('已有基线，请使用 --resume 或指定新的输出文件');
    throw error;
  } finally {
    await rm(tmp, { force: true });
  }
}

export async function loadCheckpoint(file, dataset, config) {
  const saved = JSON.parse(await readFile(file, 'utf8'));
  if (!isDeepStrictEqual(config, saved.config)) throw new Error('评测配置不一致，禁止混合结果');
  const { metadata, results, summary } = saved;
  if (!metadata?.runId || !metadata.startedAt || !Array.isArray(results) ||
      results.some((r, i) => !r?.status || r.id !== dataset.questions[i]?.id ||
        r.question !== dataset.questions[i]?.question || !Array.isArray(r.sources) ||
        typeof r.answer !== 'string' || !r.metrics) ||
      !isDeepStrictEqual(summary, summarizeResults(results, dataset.questions.length))) {
    throw new Error('评测快照损坏，原文件已保留');
  }
  return saved;
}

export async function runBatch({ dataset, config, file, resume = false, ask, onProgress }) {
  const { questions } = dataset;
  if (!questions.length || new Set(questions.map(q => q.id)).size !== questions.length) {
    throw new Error('评测集为空或题号重复');
  }
  const snapshot = resume ? await loadCheckpoint(file, dataset, config) : {
    metadata: { runId: randomUUID(), startedAt: now(), finishedAt: null },
    config, summary: summarizeResults([], questions.length), results: [],
  };
  if (!resume) await saveResults(file, snapshot, true);
  // 已保存的记录是连续前缀，超时和截断也属于已执行题目。
  for (const item of questions.slice(snapshot.results.length)) {
    const result = await evaluateQuestion(item, dataset, config, ask);
    snapshot.results.push(result);
    snapshot.summary = summarizeResults(snapshot.results, questions.length);
    if (snapshot.results.length === questions.length) snapshot.metadata.finishedAt = now();
    await saveResults(file, snapshot);
    onProgress?.(result, snapshot.results.length);
  }
  return snapshot;
}

async function main() {
  const raw = await readFile(new URL('../evals/questions.json', import.meta.url), 'utf8');
  const dataset = JSON.parse(raw);
  const input = process.argv.slice(2).join(' ') || 'Q07';
  if (input === '--all' || input === '--resume') {
    const file = process.env.RAG_EVAL_OUTPUT ||
      fileURLToPath(new URL('../evals/results/day33-baseline.json', import.meta.url));
    const snapshot = await runBatch({
      dataset, config: await readConfig(dataset, raw), file, resume: input === '--resume',
      onProgress(r, i) {
        console.log('[' + i + '/' + dataset.questions.length + ']', r.id, r.status,
          'rank', r.retrieval?.rank ?? '-', 'TTFT(ms)', r.metrics.ttftMs ?? '-');
      },
    });
    console.log(file, snapshot.summary);
    if (snapshot.summary.failedCount) process.exitCode = 1;
    return;
  }
  if (input.startsWith('--')) throw new Error('用法：--all、--resume、单题编号或问题文本');
  const item = dataset.questions.find(q => q.id === input || q.question === input);
  if (!item && /^Q\d+$/.test(input)) throw new Error('未找到评测题 ' + input);
  if (item && process.env.RAG_DOC_ID && process.env.RAG_DOC_ID !== dataset.document.docId) {
    throw new Error('RAG_DOC_ID 与评测集不一致');
  }
  const result = await askQuestion(item?.question ?? input, { k: dataset.topK });
  const { sources, answer, status } = result;
  const retrieval = item && (status === 'success' || sources.length > 0)
    ? evaluateRetrieval(item, sources, dataset.document) : null;
  console.log(JSON.stringify({
    ...result, sources: sources.length, retrieval, ...extractCitations(answer, sources),
  }, null, 2));
  if (status !== 'success') process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

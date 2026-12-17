import 'server-only';
import { z } from 'zod';
import rawQuestions from '@/data/questions.json';
import { questionSchema } from '@/lib/question-contract';

type Criterion = 'concept' | 'mechanism' | 'impact' | 'tradeoff';

const rubrics: ReadonlyMap<string, Record<Criterion, string>> = new Map([
  ['react-m-01', {
    concept: 'key 用于在同级列表的两次渲染间匹配同一项的身份。',
    mechanism: '头插或中插会改变后续索引，旧位置的组件可能被复用给另一条数据。',
    impact: '重排时索引描述位置，局部状态或未受控输入可能留在错误行。',
    tradeoff: '使用数据自带且同级唯一、跨渲染稳定的 ID。',
  }],
  ['react-m-02', {
    concept: '请求返回顺序与发出顺序独立，旧响应可能覆盖当前数据。',
    mechanism: '在 effect 清理时取消上一次请求，或维护序号并检查当前序号。',
    impact: '响应到达后，写入状态前确认它仍属于当前请求。',
    tradeoff: '取消省资源，序号守卫照顾无法取消或已进入后处理的任务。',
  }],
  ['perf-m-01', {
    concept: '先确定真实的 LCP 元素、页面和复现条件。',
    mechanism: '用 Performance 或资源瀑布定位 TTFB、发现延迟、下载、渲染延迟。',
    impact: '结合资源时序与主线程轨迹，指出主要时间消耗及其证据。',
    tradeoff: '针对主因优化，用同一条件复测，并区分实验室与真实用户数据。',
  }],
  ['eng-m-01', {
    concept: '一次构建生成可唯一定位的 release 或 commit ID。',
    mechanism: '将同一 ID 带入前端产物、错误上报和部署记录。',
    impact: '通过 ID 找到匹配的构建和 sourcemap 并做错误归因。',
    tradeoff: '回滚到一个确定的旧产物，保留回滚与发布的映射记录。',
  }],
]);

export const practiceCatalog = z.array(questionSchema).parse(rawQuestions)
  .filter(question => rubrics.has(question.id))
  .map(({ id, title, topic }) => ({ id, title, topic }));

export type PracticeQuestion = (typeof practiceCatalog)[number];

export function getGradingQuestion(id: string) {
  const question = practiceCatalog.find(item => item.id === id);
  const rubric = rubrics.get(id);
  return question && rubric ? { question, rubric } : null;
}
# 旧语法文章修复方案（保留 URL 与文章语义）

> 历史方案，已由[《英语语法的底层逻辑》](./architecture.md#英语语法的底层逻辑)取代。下文记录当时的设计和路径。

> 状态：已实现（2026-12-11），按推荐方案落地。四篇 MDX + TensesTable 错字修复完成；`npm run check` 全过（174 E2E），四路由桌面/手机结构核对通过。URL 与文章语义保留，catalog 标题/摘要/headingOffset 未动，其余文章未触碰。
> 来源：精华线路方案 `docs/grammar-essence-plan.md` §8 列出的独立修复任务。
> 约束（AGENTS.md + 用户指令）：**保留各自 URL 与文章语义**，原地修复不重定位、不改标题/摘要语义；不动其余文章；交付前 `npm run check`。

## 1. 范围

四篇问题 MDX + 一个组件拼写错误。其余七篇（introduction、element、part-of-speech、noun-phrase、adjective、adverb、basic-sentence-patterns）评估为质量良好，**不在本次范围**。

| 文件 | 问题性质 | 修复动作 |
| --- | --- | --- |
| `pages/posts/english/grammar/noun-clause.mdx` | 半成品 + 错字 | 补全空白节、修错字 |
| `pages/posts/english/grammar/adv-clause.mdx` | 结构损坏（例句错位 + 大量重复） | 按 intended 分类重建正文，保留原例句 |
| `pages/posts/english/grammar/adj-clause.mdx` | 例句重复 + 存疑 that 规则 + 错字 | 去重、删/正存疑规则、修错字 |
| `pages/posts/english/grammar/tenses.mdx` | 占位表格 + 填充结尾 | 删占位与填充，保留 16 时态参考 |
| `src/component/posts/english/grammar/TensesTable.tsx` | 拼写错误 | `have/gas been doing` → `have/has been doing` |

修复定位传统参考体系（与精华线路/剧场的旋氏体系并行），**不引入旋氏标注**，保持各文原有体系与风格。新增讲解自写，例句用通用英文句（创造性低），不搬运原书图表。

## 2. noun-clause.mdx（名词性从句）

**语义**：名词性从句当名词用，五位置（主/宾/表/同位/介宾），构造来自陈述句与疑问句。标题/摘要不变。

### 2.1 错字（原地替换）

| 行 | 现 | 改 |
| --- | --- | --- |
| 19 | 将疑问**I**的语序 | 将疑问**句**的语序 |
| 24 | 这个疑问**次** | 这个疑问**词** |
| 25 | 句子，**ß**由疑问词 | 句子，由疑问词（删 ß） |
| 26 | 把问**好**拿掉 | 把问**号**拿掉 |

### 2.2 补全空白节（完成 intended 语义，非新增选题）

现有「主语位置」已写陈述句做主语（That she will come is certain → It is certain that...）与特殊疑问句做主语（What he said is true）。需补：

- **一般疑问句做主语**（49 行空白）：`Whether she will come is certain.`（whether 引导主语从句；if 不放句首）。
- **宾语位置**（52 行空白）：`I know that he is honest.`（that 可省）；`We need to find out why the preview stopped.`（陈述语序）；`We need to know whether the export finished.`
- **表语位置**（54 行空白）：`The question is whether the export finished.`；`My idea is that we should retry.`
- **同位语位置**（56 行空白）：`The fact that the preview loaded surprised us.`（解释名词内容）；`The question whether we should retry is still open.`
- **介词宾语位置**（58 行空白）：`We talked about whether to retry.`；`It depends on what you need.`（介词后接 wh-/whether，不接 that）。

每节配 1–2 句自写讲解，风格沿用现有「构造 + 例句 + 中文译文」。五位置补齐后与开头列表（1–7 行）呼应。

## 3. adv-clause.mdx（副词性从句）

**语义**：副词性从句作状语（可有可无），构造 + 常用引导词按关系分类。标题/摘要不变。

### 3.1 问题定位

正文是两套结构交错残留：前半（约 7–72 行）例句与标题严重错位（`until` 标题下放着 `where` 例句、`地点` 节下放着 `for` 原因例句、`so that` 节下放着 `as...as` 比较例句等），后半（约 75–108 行）有正确的 `### 让步/比较/方式/伴随` 分节但例句与前半大量重复。几乎每个例句出现两次，引导词描述散乱。`## 副词性从句的构造`（4 行）是空标题。

### 3.2 修复：按 intended 分类重建（保留全部原例句与描述，只归位 + 去重）

保留开头 intro（1–3 行：副词性作状语可有可无，与名词性对比）。重建为：

```
## 副词性从句的构造        ← 补：从属连词 + 陈述句；作状语可拿掉；前置加逗号
## 常用引导词（按关系分类）
  ### 时间   when / while / until / as soon as / the moment ...
  ### 地点   where
  ### 原因   because / since / as / for
  ### 条件   if / unless
  ### 让步   although / though / even though
  ### 目的   so that / in order that / for fear that
  ### 结果   so...that / such...that
  ### 比较   as...as / so...as / than
  ### 方式   as / as if / as though
  ### 伴随   as / while / when
```

每个例句只出现一次，放在正确关系下，配原有描述（如 because「回答 why、可被 only/just 修饰」、since「既然、已知原因」、until「延续动作；短暂动作用否定」）。原例句全部保留（I was reading a book when she called me. / We waited until he arrived. / She stayed at home because it was raining. 等），不替换为剧场例句。这是结构重建而非改写语义：分类与例句都是原文已有的，只是归位去重。

## 4. adj-clause.mdx（形容词性从句 / 定语从句）

**语义**：先行词 + 关系词，关系代词/副词，限制性与非限制性。标题/摘要不变。

### 4.1 例句重复（去重，保留着色版）

多数例句出现两遍：纯文本版 + `<b className='text-rose'>` 等着色版（如 56–63 非限制性 bullet 与例句整段重复；64–70、71–77、78–85 各 plain+colored 成对；关系副词节 89–130、限制/非限制节 141–195 每例 plain+colored 成对）。

**推荐保留着色版**（高亮先行词/关系词是本文的视觉意图），删纯文本重复版。非限制性 bullet（56 与 60 行重复）去重。统一列表符号（现 `-` 与编号混用）。

### 4.2 存疑 that 规则（删 / 正）

「不能用 that 的情况」中两条不合标准语法或归因错误：

- **先行词为指人的两个并列名词时不用 that**（71–77 行）：标准语法中 that 可指人、也可用于并列先行词，此「规则」不成立。**删除该条**（如需保留，软化为「指人时 who 更常见，that 亦可」，但不列为「不能用」）。
- **先行词是专有名词时不用 that**（78–85 行）：真正原因是该从句为**非限制性**（逗号补充说明），而非「专有名词」本身。Paris 例句已在非限制性节（181–186 行）出现。**删除该独立条**，在非限制性节补一句「专有名词通常带非限制性从句（补充说明），故不用 that」即可。

其余 that 优先情况（人+物、最高级、序数词、不定代词、the only/same/very、避免重复）属常见教学偏好，保留。可靠的「不能用 that」核心保留两条：非限制性、介词提前。

### 4.3 错字

| 行 | 现 | 改 |
| --- | --- | --- |
| 23 | 如果**有关系从句有**强烈指示作用…可以用**句**有指示性的 that | 如果关系从句有强烈指示作用…可以用具有指示性的 that |
| 40 | There is nothing that **wo** can do. | that **we** can do |

## 5. tenses.mdx（动词时态）+ TensesTable.tsx

**语义**：英语十六种时态。标题/摘要不变。**锚点约束**：保留 `<span id="heading-0" />` 别名、h1「动词时态」与 catalog `headingOffset: 1`（架构说明记录的旧元数据标题偏移），不得改动。

### 5.1 删除明显垃圾

- 占位 markdown 表格（约 102–105 行：Header 1/2/3、Row 1/2）——未完成占位，删。
- 填充结尾句（约 107 行：「Understanding and practicing these tenses will help you... Keep practicing...」）——空泛 cheerleading，删。

### 5.2 组件拼写

`TensesTable.tsx` 第 8 行 `have/gas been doing` → `have/has been doing`（完成进行·现在）。

### 5.3 保留 16 时态参考

开头中文「两态」推荐（简单/完成、be 看作动词 + 分词看作形容词补语）+ `<TensesTable/>`（4×4 形式表）+ 逐时态英文用法列表（Present/Past/Future × Simple/Continuous/Perfect/Perfect Continuous，16 项 Usage+Example）都是文章实质参考，**保留**以维持「十六种时态」语义。

**待决**：逐时态列表目前是英文 body，与中文 intro 风格不一致。选项：
- A（推荐，最小改动）：保留英文列表，仅删占位/填充 + 修组件错字；可加一句中文桥接把「两态推荐」接到「16 时态参考表」。
- B（可选增强）：把逐时态列表的标题/Usage 本地化为中文（例句保留英文），与 intro 一致。改动面更大，仍保留 16 时态语义。

## 6. 通用约束与验证

- 原地编辑，文件路径/URL 不变；catalog 标题/摘要/状态/headingOffset 不变（tenses 锚点别名保留）。
- 不引入旋氏体系标注（这些是传统参考文）；新增讲解自写，例句通用。
- 不动其余七篇与精华/剧场系列。
- 修复后跑 `npm run check`（先 build 再 content；知识快照随 build:knowledge 重建）；核对受影响四路由的静态正文与 head；adj-clause 着色版与 adv-clause 重建结构在桌面/手机目视检查；不新增断链/重复 id。
- 不提交 dist/测试报告；改动未提交，交付说明列改动与检查结果。

## 7. 实施顺序（批准后）

1. TensesTable 错字 + tenses 删占位/填充（最小、独立）。
2. noun-clause 错字 + 补全五位置。
3. adj-clause 去重 + 删/正存疑规则 + 错字。
4. adv-clause 结构重建（工作量最大，保留原例句归位去重）。
5. `npm run check` + 四路由目视核对。

## 8. 待决项（请用户拍板）

1. adj-clause 重复例句保留**着色版**（推荐）还是纯文本版？
2. adj-clause 存疑 that 规则：**删除指人并列条 + 专有名词条归并非限制性**（推荐）还是保留并软化措辞？
3. tenses 逐时态英文列表：**A 最小改动保留**（推荐）还是 B 本地化为中文？
4. adv-clause 确认按 §3.2 分类**结构重建**（保留全部原例句，仅归位去重）——这是修复损坏正文的唯一合理方式，确认即可。
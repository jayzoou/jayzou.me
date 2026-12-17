# 语法精华线路：词性/修饰 → 简单句 → 三大从句 → 从句简化 — 内容方案

> 历史方案，已由[《英语语法的底层逻辑》](./architecture.md#英语语法的底层逻辑)取代。下文记录当时的设计和路径。

> 状态：决策已批准（2026-12-11）：① 落地形态选 **B 新建并列分类「语法精华」**；② 外围（主谓一致/情态、比较/条件）**收录为短节/选读箱**；③ 旧文质量问题**另开修复任务，本次全程不动原文**（含旧 introduction）。
> 因不动旧 introduction，新分类自带一篇 introduction 作为线路总纲（全景 + 四站地图 + 方法论 + 术语对照 + 出处），共 5 篇新文章 + Index.mdx。
> 素材：语法分类 11 篇 + 语法剧场 23 篇全部正文（已逐篇研读）；introduction 全景图（grammar.svg）；
> 剧场方案 `docs/grammar-theater-plan.md` 已批准的决策（A1 旧文保留为参考、D1 讲解自写+例句标来源）。
> 本方案遵循 AGENTS.md：保留现有 URL 与文章语义、目录唯一来源、交付前 `npm run check`。

## 1. 目标与定位

**一句话**：把两个系列 34 篇正文压缩成一条「读完就能建立语法系统概念」的精华线路，
沿 introduction《花一周掌握"够用"的英语语法》的脉络：**词性/修饰关系 → 简单句 → 三大从句 → 从句简化**。

三层关系（精华线路不替代任何现有系列）：

| 层 | 载体 | 用途 |
| --- | --- | --- |
| 精华主线（本方案） | 4 篇新文章 + introduction 升级为线路总纲 | 一周读完，建立可推导的系统概念 |
| 交互练习 | 语法剧场 23 集 | 每 stage 末尾链接对应集，动手还原/判题 |
| 参考手册 | 语法分类旧 11 篇 | 按概念查阅（16 时态表、限定词全表等） |

读者画像沿用剧场定位：读过传统语法书但「背了忘」的技术读者，需要读英文文档、写 commit/PR。
精华线路是**静态阅读**（图 + 例句 + 少量折叠自查），不新增交互原语；动手部分交给剧场。

## 2. 素材盘点与质量发现

### 2.1 语法分类 11 篇

| 文章 | 质量 | 精华线路取用 |
| --- | --- | --- |
| introduction | 好，脉络即本线路骨架 | 升级为总纲：保留全景图与结语，加四站线路图与阅读顺序 |
| element（成分） | 好；8 成分收敛到 5（主谓宾补状）是现成的精华动作 | Stage 2 开篇直接用其收敛结论 |
| part-of-speech（词性） | 好；9 词性归 4 大类 + 连词 | Stage 1 主干 |
| noun-phrase（名词短语） | 好但偏细（前/中/后位限定词全表） | 取三插槽、可数性、冠词判断；限定词顺序表降为参考链接 |
| adjective（形容词） | 好，速读风格 | 取「定语=贴标签 / 补语=叙述状态」位置语义 |
| adverb（副词） | 好；8 类副词清单偏细 | 取位置两原则 + 频率/焦点副词 + 连接副词警告 |
| basic-sentence-patterns（基本句型） | 好；「先抓主干」教学与配价解释 | Stage 2 主干，与剧场 E1 合并取材 |
| noun-clause（名词性从句） | **半成品**：宾语/表语/同位语/介词宾语四节空白；错字（"疑问I""疑问次""问好""ß"） | 只取「陈述句+that / 疑问句改语序」构造骨架；五位置与例句以剧场 E14 为准补全 |
| adj-clause（定语从句） | 中：每个例句重复两遍（纯文本+着色版）；非限制性 bullet 重复；部分 that 规则存疑（"先行词为指人并列名词不用 that"不合标准语法；"专有名词不用 that"实为非限制性问题）；错字 "wo can do" | 取先行词/关系词/关系副词框架与限制/非限制语义差；that 规则只保留可靠核心（非限制性不用 that、介词提前不用 that） |
| adv-clause（状语从句） | **结构损坏**：例句与标题错位（until 标题下是 where 例句、because/since/as 内容散乱）、大量重复行 | 不复用正文；只取引导词清单，按剧场 E15 重写 |
| tenses（时态） | 前半有价值（推荐简单/完成两态、be 看作动词+分词看作形容词补语）；后半是泛化英文内容 + 占位表格（Header 1/Row 1） | 取开头两态思想；参照点法以剧场 E6 为准；16 时态表留作参考互链 |

### 2.2 语法剧场 23 篇

质量均匀、例句自写、来源标注规范，是**从句、减化、动词系统三块的最佳素材**：

- 第一季（单句）：E1 五句型（换 be/加 be 两检验）、E2 be+分词三读法、E3 名词短语插槽、E4 修饰语位置、E5 比较句还原。
- 第二季（动词）：E6 时态参照点（failed at 09:00 / has failed twice / By noon had failed 三连）、E7 分词角色、E8 语态=读者追踪谁、E9 情态（规定 vs 推断）、E10 条件反事实、E11 动名词/不定式（待办 vs 回忆）。
- 第三季（组合）：E12 并列对称、E13 主谓一致、E14 名词性从句（嵌入疑问语序）、E15 状语从句（when 两用）、E16 关系从句（缺口还原+逗号范围）、E17 倒装。
- 第四季（改写）：E18 减化总论（四项检查）、E19 关系减化、E20 名词性减化、E21 状语减化（悬荡修饰语）、E22 结业改写（四项自查）。

剧场的**还原法**（找骨架 → 看组合 → 还原检验）与**四项检查**（谁做/时间参照/谁承受/逻辑关系）
是精华线路的方法论脊柱，全程复用。

### 2.3 体系冲突（继承剧场方案决策 A 的处理）

旧语法系列是传统参考体系（16 时态），剧场是旋氏体系（时态坍缩 2×2、be 空动词、非事实退层）。
introduction 的脉络本身已偏旋氏构造系统（五句型 → 从句 → 分词简化）。精华线路沿构造系统主线，
冲突处显式标注「旋氏体系」并互链旧文（与剧场 E6 对传统 16 时态的做法一致）。

## 3. 精华系统的核心概念（读者读完应带走的一句话）

**英语句子 = 动词决定的骨架 + 挂在骨架上的修饰语；复杂句只是把句子「降级」成词性塞进插槽，
减化是「降级 + 省略」的逆操作；任何长句都能用「找骨架 → 认连接 → 还原检验」拆开。**

一条「降级」脊柱统一全部四站：

```mermaid
flowchart TB
  W["词有词性<br/>名词类 · 动词类 · 形容词类 · 副词类"] --> M["修饰有方向<br/>形容词类→名词类<br/>副词类→动词/形容词/副词"]
  M --> S["简单句<br/>动词的及物性×完全性 → 五种骨架"]
  S --> D1["词降级（非谓语）<br/>分词 doing/done → 形容词<br/>动名词/不定式 → 名词"]
  S --> D2["句降级（从句）<br/>+that/wh-/whether → 名词性<br/>+关系词 → 形容词性<br/>+从属连词 → 副词性"]
  D1 --> R["从句简化<br/>省连接词与重复元素 + 限定动词降级为非谓语"]
  D2 --> R
  R -.->|还原检验：谁做/何时/谁承受/什么关系| S
```

配套两个「够用」边界（两篇导读都已声明，精华线路保留）：
- 语法只给插槽，**不告诉你某个动词及物与否、接什么搭配**——那是广读的任务。
- 纯习惯用法（介词搭配等）理解法推不出，靠积累。

## 4. 四站章节大纲

> 每站一篇，静态阅读约 10–15 分钟；四站 + 总纲 ≈ 一周节奏（每天一站 + 复盘）。
> 每节标注素材来源；「砍」列出精华版不收录、留给参考/剧场的内容。
> 主线例句沿用 introduction 的猫句族（与全景图呼应），验证例句用剧场的发布记录（互链）。

## Stage 1 · 词性与修饰关系：词有类，修饰有方向

目标：看到任何一个词，知道它是什么材料、能修饰谁、能坐在哪。

| 节 | 内容 | 素材来源 | 砍 |
| --- | --- | --- | --- |
| 1.1 四大词类 | 9 词性归 4 类（名词类=名/代/数；动词类；形容词类=形/冠/物主；副词类=副/介词短语）+ 连词是桥梁；一句标注到底：I carefully read three interesting books at home yesterday | grammar/part-of-speech | 逐词性定义清单 |
| 1.2 修饰两条规则 | 形容词类→名词类；副词类→动词/形容词/副词；猫句渐进：I like cats → cute cats → really like → very cute | grammar/introduction | — |
| 1.3 名词短语三插槽 | 限定词+形容词+名词，三位皆可从缺各有条件；单数可数必须有限定词（I bought book ✗）；撕纸实验讲可数性；a/an/the/零冠词三问判断（能说"一个"→a/an，能说"那个"→the，否则零冠词）；复合名词 flower shop 单数、five-year-old 连字符压缩 | grammar/noun-phrase + 剧场 E3 | 前/中/后位限定词全表（留参考链接）；专有名词特殊化细节 |
| 1.4 形容词两个位置 | 名词前=贴标签/特质（a busy man 大忙人）；补语位=叙述一时状态（busy today）；chief/certain 只能定语；长短语去补语位或后置（someone important、18 stories tall） | grammar/adjective + 剧场 E3 | 只能定语的三类形容词细分、a- 形容词清单 |
| 1.5 副词位置两原则 | 靠近对象 + 只认一个对象（Mia filmed the puppy playing in the yard quietly 歧义例）；频率副词：普通动词前、be/助动词后；only 位置决定焦点；连接副词 however 不是连词，逗号不能硬接两句 | grammar/adverb + 剧场 E4 | 8 类副词全清单（保留方式/频率/焦点+连接副词警告） |
| 1.6 介词短语 | 介词+名词短语，四大词类都能修饰；片语动词 vs 介词短语（turn on the light 是 SVO / sleep on the couch 是 SV）；空间介词点线面体是主观认定（at my office 碰面点 / in my office 立体空间） | 剧场 E4 | 点线面体全部例句（保留 office 对比例） |

站末图：词性修饰地图（四大类 + 修饰箭头 + 介词短语万能修饰）。
站末练习链接：剧场 E3（插槽装配）、E4（副词摆位）。
自查折叠：给 3 个名词短语补限定词；把一句歧义副词句改清楚。

### Stage 2 · 简单句：动词决定骨架

目标：任何句子能拆出骨架；知道动词该用什么形式。分三块：骨架 / 动词形式 / 两个检查。

| 节 | 内容 | 素材来源 | 砍 |
| --- | --- | --- | --- |
| 2.1 成分=插槽 | 8 成分收敛到 5：主谓宾补状（表语=主语补语；同位语≈名词可忽略；定语并入名词短语）；主干 vs 修饰语：I found the cat 扩写成长句再拆回 | grammar/element + grammar/basic-sentence-patterns | 8 成分逐一定义 |
| 2.2 五种句型 | 及物性×完全性 → SV/SVO/SVC/SVOO/SVOC，一表一例；**换 be 检验**（连缀动词=各种各样的"是"：look/seem/become）；**加 be 检验**（宾补：I find the purse pretty → The purse is pretty ✓）；同一动词及物/不及物看本句用法（It doesn't bite）；及物性靠广读 | 剧场 E1 + grammar/basic-sentence-patterns | 每句型 3 条判断要点（保留检验两招） |
| 2.3 限定 vs 非限定 | 只有限定动词能撑句子；**分词=形容词**（a failing check vs The check is failing；falling/fallen leaves）；**动名词/不定式=名词**（I enjoy swimming；remember to do 待办 vs remember doing 回忆；stop to check 停下来去查 vs stop checking 停止查） | 剧场 E1/E7/E11 | 动词搭配清单（保留 remember/stop/look forward to 三个对比例） |
| 2.4 be+分词三读法 | 状态（The door was closed when I got there）/ 进行（is confusing new readers 保留宾语）/ 被动（was closed by the guard 有执行者）；线索：very、剩余宾语、by 短语、上下文；It's gone 是结果状态不是被动；【标注】旋氏"be 空动词"视角与传统进行/被动分析并排 | 剧场 E2 | — |
| 2.5 最小时态 | 只问两个问题：**何时发生**（现在/过去/未来）× **到哪个参照点**（简单式=时间括弧，完成式=累计箭头）；三连例：The job failed at 09:00 / has failed twice so far today / By noon, had failed twice；进行/被动是 be+分词的组合不是第三维度；未来：will + 现在式表日程；【标注】旋氏两态 vs 传统 16 时态，互链 grammar/tenses | 剧场 E6 + grammar/tenses 开头 | 16 时态全表与逐时态用法（留参考） |
| 2.6 语态一句话 | 主动/被动=读者追踪谁（CI rebuilt the bundle / The bundle was rebuilt）；被动=be+过去分词，可叠进行/完成（is being rebuilt / has been rebuilt）；不及物动词无被动 | 剧场 E8 | 语态选择的全部写作场景 |
| 2.7 两个检查（短节） | 主谓一致：动词跟中心词走（The list of failed jobs is long；a number of 复数 / the number of 单数；Ten minutes is enough 整体读法）；情态助动词：must 规定 vs must have done 推断、don't have to ≠ mustn't | 剧场 E13 + E9 | 一致的全部特例；情态动词全表 |

站末图：五句型决策树（及物？完全？）+ be+分词三读法判别流 + 时态 2×3 参照点图。
站末练习链接：剧场 E1（句型工作台）、E2（分词判题）、E6（时态参照点）。
自查折叠：拆 3 句主干标句型；给同一事实选时态并说明参照点。

### Stage 3 · 三大从句：把句子降级成词性

目标：任何复杂句能看出「哪个句子被降级塞进了哪个插槽」。统一概念先行：从句不是新句型。

| 节 | 内容 | 素材来源 | 砍 |
| --- | --- | --- | --- |
| 3.0 统一概念 | 从句=完整句子+连接词，降级成名词/形容词/副词，坐主句对应插槽；三种从句一张图 | 剧场方案 E11 定理 + introduction | — |
| 3.1 名词性从句 | 三个来源：陈述句+that（无意义路标）/ 特殊疑问句（wh- 现成连接词）/ 一般疑问句+whether（是否）；**内部陈述语序**（why the preview stopped ✗ why did the preview stop）；五位置：主/宾/表/同位/介词宾语（介词后接 wh-/whether 不接 that）；it 形式主语末重心；检验：整块换 the answer/the result | grammar/noun-clause 骨架 + 剧场 E14（补全旧文缺失四节） | whether/if 全部辨析（保留"介词后/接 to do 用 whether"一条） |
| 3.2 关系从句 | 先行词=重复元素，关系词=从句中改写的重复元素；**缺口还原**（the report that failed validation → The report failed validation；the report that we reviewed → We reviewed the report）；关系代词 who/whom/whose/which/that vs 关系副词 when/where/why（缺口是状语才用关系副词）；宾语关系词可省、省后别补 it；限制 vs 非限制：逗号=补充说明、不用 that、范围差（A/B/C 报告例：that failed 选 A、C / , which failed 说全部） | grammar/adj-clause + 剧场 E16 | that 优先六情况（只留"非限制性不用 that、介词提前不用 that"）；旧文重复例句与存疑规则 |
| 3.3 副词从句 | 连接词=逻辑关系标签：时间 when/while/after/before/until、原因 because/since/as、条件 if/unless、让步 although、目的/结果 so that / so...that、比较 than/as...as、方式 as/as if；**先定关系再选词**（after ≠ because）；可拿掉=状语；前置加逗号；时间/条件从句现在式表未来（When the review ends, we'll publish） | 剧场 E15 + grammar/adv-clause 引导词清单（正文重写） | 旧文损坏正文；每个连接词的全部例句（每类留 1 例） |
| 3.4 同形判别 | 同一份报告三种从句：that the report passed（内容）/ after it passed（时间）/ that passed（哪份）；when 两用：When the review ends, we'll publish（时间状语）vs We don't know when the review will end（嵌入疑问）；判别流：能换 the answer→名词性；修饰名词且有缺口→关系；可拿掉且回答何时/为何/何种条件→副词 | 剧场 E16 终幕 Answer + E15 | — |
| 3.5 并列（短节） | and/but/or 连接对等成分，两边语法地位相同；逗号 splice 警告；both...and 框住的范围（both read... and validate...） | 剧场 E12 | 成对连接词全清单、共享主语细节 |
| 3.6 选读箱（两则） | ① 比较句=主句+than/as 副词从句，还原两句检验对称（My car is bigger than you ✗ → than yours）；than/as 不是关系词。② 条件与反事实：开放条件（现在式表未来）vs 过去反事实（had done / would have done）vs 混合（had enabled this morning, would be faster now）；【标注】旋氏"向过去退一层" | 剧场 E5 + E10 | 比较句倒装/冠词细节；虚拟语气全部公式 |

站末图：从句降级图（一个句子 → 三个插槽）+ 三类从句同形判别流。
站末练习链接：剧场 E14（嵌入疑问）、E16（缺口还原）、E15（when 两用）、E5（比较还原滑杆）。
自查折叠：把直接问句嵌进交接记录；给同一主句配三种从句并说明各自作用。

### Stage 4 · 从句简化：长句写短，短句还原检验

目标：知道什么能省、什么必须留；任何减化结构能还原回完整从句。

| 节 | 内容 | 素材来源 | 砍 |
| --- | --- | --- | --- |
| 4.0 两种操作 | 减化=省连接词/重复元素 + 限定动词降级为非谓语；底线=读者能还原原意；分词本身不标时态，时间靠语境/时间词 | 剧场 E18 | — |
| 4.1 省略 | 宾语 that（I know (that) cats are cute）；宾语关系词（the report (that) we reviewed）；比较句重复动词（than Unit 4 (is) / did）；并列共享主语 | introduction + 剧场 E5/E12/E18 | — |
| 4.2 关系从句→分词后置 | 主动 -ing（cats that play with toys → cats playing with toys）；被动 done（files that were generated by CI → files generated by CI）；去 that+be、留 by 执行者；时间线索可能要保留（had failed before noon）；与"只省宾语关系词"是两种操作 | introduction + 剧场 E19 | 不定式修饰（the first release to include...）降为一句提示 |
| 4.3 副词从句→分词短语 | **同主语规则**（After we updated..., we reran → After updating..., we reran）；异主语保留完整从句（Mina checked, Kai archived 不能省）；**悬荡修饰语**（After updating the config, the tests passed ✗ 测试不能更新配置）；保留连接词保逻辑（Unless restarted ≠ When restarted） | introduction + 剧场 E21 | — |
| 4.4 名词性从句→wh-+to do / having done | what we should log → what to log；whether she should retry → whether to retry；that she had changed → having changed（同主语）；异主语保留从句（Rin confirmed that Kai had changed 不能丢 Kai） | 剧场 E20 | — |
| 4.5 还原检验四项 | 谁做（执行者）/ 从哪个时间点看（参照）/ 谁承受（语态）/ 什么逻辑关系（连接词）；结业改写：发布说明四项自查（角色/范围顺序/比较与待定/易读） | 剧场 E18 + E22 | 结业改写全文（留链接，精华版给一段简化练习） |
| 4.6 回到全景 | 一张图收束全系统（骨架→修饰→降级→减化，还原是逆向检验）；广读方法：把练习带回真正想读的 README，找骨架、还原一句 | 两篇 introduction | — |

站末图：减化决策树（同主语？主动/被动？连接词保不保？）+ 全景收束图（复用/改绘 grammar.svg）。
站末练习链接：剧场 E19/E20/E21（三个还原滑杆）、E22（结业改写）。
自查折叠：压缩一句关系从句并还原验证；判断一句悬荡修饰语并修复。

## 5. 主线例句与图计划

- **主线例句**：introduction 猫句族贯穿四站（I like cats → I really like cute cats → I like cats that play with toys → Because I like cats, I often watch cat videos → cats playing with toys / Liking cats, I watch cat videos），与全景图呼应，读者在总纲见过的句子在各站逐层展开。
- **验证例句**：剧场发布记录族（build/release/checks），每站自查折叠用 1–2 句，互链对应集。
- **图**（Mermaid via ArticleDiagram，沿用剧场导读做法；全景收束图可改绘 grammar.svg）：
  D1 词性修饰地图 / D2 五句型决策树 / D3 be+分词三读法 / D4 时态参照点 / D5 从句降级图 / D6 同形判别流 / D7 减化决策树 / D8 全景收束。
  图需视觉验证（博客风格约定），Mermaid 渲染后逐张核对。

## 6. 体系标注与版权红线（继承剧场方案）

- 讲解 100% 自写；引用旋元佑原书例句逐处标「原文例句」，篇首一行来源标注（codeyu 社区数字化版，CC BY-NC 4.0）；不整章搬运、不复制原书图表。
- 旋氏个人体系与学界共识分歧处（时态坍缩、be 空动词、非事实退层）显式标注「旋氏体系」，互链旧文传统分析。
- 术语用大陆通行（从句/短语/宾语），首次出现括注书中台版术语（子句/片语/受词）；总纲放对照表（沿用剧场导读）。
- 旧文质量问题（§2.1）不在本方案内修复；精华线路不复用损坏正文，避免把错误带进新文章。是否另行修复旧文由用户决定。

## 7. 落地形态（已选 B）

> 决策：选 **B 新建并列分类**。下方 A/C 为当时备选分析，保留备查。

约束：AGENTS.md 要求保留现有 URL 与文章语义；剧场方案决策 A 已定「旧文保留为参考手册」。

- **A（推荐）：语法分类内新增 4 篇精华文章，introduction 升级为线路总纲。**
  catalog 顺序：introduction → 四站 → 其余旧文（参考）。分类页自然呈现「主线在前、参考在后」。
  新 slug 建议：`words-and-modifiers` / `simple-sentence` / `three-clauses` / `clause-reduction`（均不与现有冲突）。
  理由：贴合「把语法系列精简成精华体系」的意图；读者从现有入口直接进主线；不新增分类；旧文 URL 全保留。
  代价：同一分类内主线（旋氏标注）与参考（传统）并存，靠总纲一句话说明 + 文内学派标注区分。
- **B：新建并列分类「语法精华」。** 隔离最干净（沿用剧场先例），但英语学习下出现三个语法分类，导航变重；且与「精简语法系列」的意图略远。
- **C：一篇长文四章。** 单次阅读负担过重（预计 1.2 万字+），失去一周节奏与分站练习链接，维护困难。不推荐。

实施清单（已完成）：catalog 新增分类 `english/grammar-essence` + 5 条 published（introduction 总纲 + 四站）；
新建 `pages/posts/english/grammar-essence/` 下 Index.mdx（通用 CategoryPage）与 5 篇 MDX；8 张 Mermaid 图桌面/手机渲染验证；
`npm run check` 全过（lint/类型/校验器测试/构建/内容/知识/性能/174 项 E2E）。旧文全程未动。

## 8. 决策记录（2026-12-11 已拍板）

1. **落地形态 = B**：新建并列分类「语法精华」`english/grammar-essence`，与 grammar / grammar-theater 并列；旧文全保留为参考。
2. **外围收录**：Stage 2 的主谓一致/情态作短节，Stage 3 的比较/条件作选读箱，保持系统完整并控制篇幅。
3. **旧文修复另开任务**：noun-clause 半成品、adv-clause 损坏、adj-clause 重复与存疑规则、tenses 占位表，列为独立后续任务；本次精华线路全程不改任何原文（含旧 introduction）。
4. 新分类自带 introduction 总纲；剧场导读/分类页互链入口本次不加（避免动已发布文章），后续如需另行批准。

### 后续独立任务：旧语法文章修复（本次不做）

- noun-clause：补全宾语/表语/同位语/介词宾语四节，清理错字。
- adv-clause：重建正文结构（例句与标题对齐、去重）。
- adj-clause：去除重复例句与重复 bullet，复核 that 规则（删存疑条），修错字。
- tenses：删除占位表格与泛化英文 filler，保留两态思想与 16 时态表。
- 修复时保留各自 URL 与文章语义，按 AGENTS.md 走 `npm run check`。
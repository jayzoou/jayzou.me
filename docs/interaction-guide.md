# jayzou.me 文章交互与组件复用

写本站文章时配合[文章指南](article-guide.md)使用。以下路径对应现有实现。选定组件后读它的源码、样式和一个真实调用点，以当前导出、依赖与行为为准。

## 先决定读者要看见什么

只在操作能让读者验证一个判断时加交互。比如讲布局和变换，值得让读者观察移动一个元素后旁边的价签是否跟着动。只解释一个名词，通常一句话就够了。

- 操作前用正文指出要看的变化。默认状态让读者知道从哪里开始。优先一次改变一个条件，操作、读数、结果靠近放置。结果旁解释因果，别把主线放在最后一次点击之后。
- 对比要能看出哪些条件保持相同。步骤有依赖时提供暂停、回退或重置。可直接点选的状态无需强制从头播放。真实测量写清环境与局限，推演、回放和模拟值明确标识。
- 不引用组件默认值以外的数字或行为。比如 [Motion](../src/component/posts/frontend/Paint.tsx) 固定比较汽水罐右移 60px 后价签的位置，且没有传距离的参数。讲同一件事可以直接用。若文章要对照 32px 和 64px，先判断是否确有必要，再考虑兼容原有调用的参数或另做局部演示。价签是否移动能说明布局差别，不能证明一定启用了 GPU 合成。

## 按用途找组件

| 需要 | 先看这里 | 使用边界 |
| --- | --- | --- |
| 文章内的学习站入口 | [LearningLinks](../src/component/LearningLinks.tsx)，示例见 [流式对话](../src/component/posts/ai/streaming/StreamPractice.tsx) | 使用公开路径清单的键和本篇引导语。未配置域名时公网隐藏入口。 |
| 标题、代码、表格和导航 | [ArticleLayout](../src/component/ArticleLayout.tsx)、[HeadingAnchor](../src/component/HeadingAnchor.tsx)、[ArticleSeries](../src/component/ArticleSeries.tsx) | MDX 已映射 h2/h3、pre、table。保留旧标题 ID。代码由编译期 Shiki 处理，复用复制功能。无需另写顶部导航或翻篇。 |
| 图片、静态图解与流程图 | [ArticleImage](../src/component/ArticleImage.tsx)、[ArticleDiagram](../src/component/ArticleDiagram.tsx) | 图片附 alt，Mermaid 图提供 label 和图源。正文说清图中要看的关系，别自行实现预览弹层。 |
| 交互阅读和直接阅读 | [Reading、Experiment、Lab](../src/component/posts/js-core/Reading.tsx) | 有模式切换需求的文章用一个 Reading 包住相关正文。无外框的实验用 Experiment，有标题面板用 Lab。两者都响应阅读模式并排除控件索引。纯文字页免加开关。 |
| 小型选择与结果 | 同一文件的 Choices、Results 和 [Button](../src/component/ui/Button.tsx) | Choices 接收 label、options、value、onChange。Results 用 rows 展示键值对。简单动作优先原生语义与现有按钮。参照[点赞实验](../src/component/posts/js-core/Likes.tsx)。 |
| 逐步回放、进度与暂停 | [Playback、PlaybackBar](../src/component/lab/Playback.tsx) | Playback 传 step、last、seek、label，last 是末帧下标。自行控制播放逻辑时才用 PlaybackBar。不要再开一套并行计时器。 |
| 全景图入口与弹窗 | [MapActions、LessonMap、MapChapter](../src/component/lab/LessonMap.tsx) | 需要跨章节定位时参考[浏览器全景图](../src/component/posts/frontend/Atlas.tsx)。入口关联目录和手机工具栏，MapChapter 按 `heading-N` 跳转。普通局部图无需挂全局入口。 |
| 场景切换、执行时间线、数据检查 | [ScenarioSwitch、ExecutionTimeline、DataInspector](../src/component/panorama/LabControls.tsx) | 分别使用 choices、steps 和 items。区分当前步和可达上限，切场景时核对残留状态。参照 [Agent 实验](../src/component/posts/ai/agent/Experiments.tsx)。 |
| 全景流程、代码对照与源码阅读 | [FlowMap](../src/component/panorama/FlowMap.tsx)、[CodeCompare](../src/component/panorama/CodeCompare.tsx)、[CodeReader](../src/component/panorama/CodeReader.tsx)、[ExperimentPlayer](../src/component/panorama/ExperimentPlayer.tsx) | 先看 [PanoramaLesson](../src/component/panorama/PanoramaLesson.tsx) 的数据和状态约定。普通代码片段直接用围栏。不要为一个切换按钮搬进整套全景页。 |
| 浏览器专题的实验框、滑杆、阶段图 | [frontend/Lab](../src/component/posts/frontend/Lab.tsx) 的 Lab、Pick、Slider、Player、Stages | 依赖专题样式和语义。Pick 用 onPick，Slider 用 change，Player 包装 Playback。这里的 Lab 默认标为「实际运行」，推演要显式传入合适的 kind。与上方通用 Lab 不可随意互换。 |

### 找到候选后怎么选

1. **直接用**。行为、文案、默认值、阅读模式都吻合，沿用原组件和接口。
2. **组合用**。结构相同但数据不同，用已有面板、选择、回放和结果组件拼起来。新代码只负责本篇的数据与状态。先查 `src/lib/lab/` 和同主题现有模型，避免复制计算逻辑。
3. **兼容扩展**。若差异确为多篇都会使用的能力，先查全部调用点，用可选参数保留旧行为，测试新旧用法。避免为单篇特殊情况给公共组件塞主题分支。
4. **新增局部组件**。现有组件无法准确表达时，把实验和局部样式放在相应的 `src/component/posts/<主题>/`。等出现真实复用需求再提取公共部分。增加共享能力时同步更新本表和一个调用示例。

例如写一次新对照，先在 MDX 引入 `Reading` 和本篇的实验组件。实验内部可组合 `Lab`、`Choices` 和 `Results`，让同一个状态驱动选项与读数。已有实验自己带面板或计时器时，直接嵌入，避免套两层框或出现两组播放按钮。

## 让新实验看起来属于同一篇文章

- 先对照同系列一篇实际页面。参照[样式变量](../src/styles/tokens.css)、[正文](../src/styles/prose.css)、[实验面板](../src/component/lab/lab.css)和[播放条](../src/component/lab/playback.css)。延续原有按钮语气、选中态、反馈位置和留白，不另起一套整页主题。
- 正文和控件分层用 `--text-reading`、`--text-lab`、`--text-control`。面板复用 `--lab-padding`、`--lab-line`、`--color-surface`、`--radius-lg`。控件沿用 `--control-height`、`--radius-control`、`--color-brand`、`--color-mark` 等。配色不能是唯一的状态标记。
- `lab.css` 只覆盖指定容器，`Reading` 会引入它。优先用现成外框，核对实际加载的 CSS。AI 全景实验可像 [Agent 实验样式](../src/component/posts/ai/agent/Lab.module.css) 那样组合 [workbench](../src/component/panorama/LabControls.module.css)。局部布局用相邻的 CSS Module 或主题作用域，避免借用其他文章的类名、重置全局元素或扩大公共选择器。
- 按钮、滑杆和选择组有可读名称、键盘焦点及选中或禁用状态。手机上不依赖悬停、精确拖动或页面横向滚动。遵循减少动态效果偏好。图文关键信息可静态阅读。
- 保持静态渲染与浏览器首次渲染一致。浏览器 API 放在事件或 Effect 中，切换阅读模式、离开路由时停止无用计时、监听与异步任务。隐藏节点可能仍然挂载，不能只靠 `hidden` 结束播放。

## 验收时实际走一遍

| 场景 | 观察重点 |
| --- | --- |
| 首次进入、完全不操作 | 标题、默认值、对应代码和结论一致。直接看静态 HTML 也能复述关键步骤。 |
| 操作、反复切换、回退、重置 | 结果随正确的状态更新，计时器不叠加。键盘和触屏能完成主要操作。无此功能的场景按实际记录。 |
| 有阅读开关时，切换并用 `?mode=read#章节ID` 直达 | 控件正确收起，锚点不漂移，正文没有指向空白位置的关键解释。切回后可以继续操作。 |
| 桌面与手机、窄屏、站内跳转与返回 | 对照参照页核对间距、按钮、焦点、溢出、导航与控制台，检查有没有影响其他文章。 |

可按主题参考 [阅读测试](../tests/e2e/article-reading.spec.ts)、[浏览器渲染测试](../tests/e2e/browser-rendering.spec.ts) 或 [Agent 测试](../tests/e2e/agent.spec.ts)。把实际观察和未验证项写回[审稿页](article-guide.md)，不把通用用例的结果当作本篇的实测记录。

# AI 协作开发工作流 · AI Dev Workflow Skill

**v1.4** · 给独立开发者和小团队的中文 Agent Skill。用一份当前任务记录，让策划、实现和审查窗口对齐版本，保护已经验收的功能。

**先试一次只读接管。** 不用先改工程、配置 Obsidian 或启动多个 Agent。你可以用它做一款游戏、接手旧软件，也可以只审查一处改动。

[下载完整仓库](https://github.com/Cllent7/ai-dev-workflow-skill/archive/refs/heads/main.zip) · [Skill 入口](guide-ai-development/SKILL.md) · [工作流手册](guide-ai-development/references/workflow.md) · [窗口提示词](guide-ai-development/references/windows.md) · [可选归档](#个人知识库)

## 不知道选哪套？从这里开始

将 [通用启动指南](START.md) 交给 Agent，发送「按照这个文件启动我的开发工作流」。Agent 先了解你的项目和目的，推荐模式，确认后再按需取用。默认不预设项目、不绑定笔记库。网站可直接引用 [启动指南 Markdown](https://raw.githubusercontent.com/Cllent7/ai-dev-workflow-skill/main/START.md)。

## 按场景复制提示词

[打开全部 10 组提示词](guide-ai-development/references/windows.md) · [网站可读取的 Markdown 原文](https://raw.githubusercontent.com/Cllent7/ai-dev-workflow-skill/main/guide-ai-development/references/windows.md)

| 你现在需要做什么 | 选择 |
|---|---|
| 第一次试用、长期安装 | 01、02 |
| 从零策划、接手老项目、换 Agent | 03 至 05 |
| 分配任务、执行、独立审查、部分验收 | 06 至 09 |
| 项目归档、技术复盘 | 10 |

网站只需展示上面的公开 Markdown。个人配置和专用提示词请单独保存。原文地址跟随 main 更新，固定版本时把 main 换成已核验的提交号。

## 复制给 Agent

### 第一次使用

仓库名为 `ai-dev-workflow-skill`，安装和调用时使用内部 Skill 名 `guide-ai-development`。

在目标项目的窗口里发送下面这段话。需要 Agent 具备联网及本地读取能力。

```text
从 https://github.com/Cllent7/ai-dev-workflow-skill 下载到独立临时目录，记录实际提交版本。
检查 guide-ai-development/SKILL.md 和相关资源，按其中的只读接管流程检查我当前打开的项目。
区分工具包目录与项目目录。不要安装、运行下载的脚本、修改项目或连接私人知识库。
请说明正式入口、版本、已认可的行为、当前任务、冲突与下一步。查不到的标为未知。
```

没有联网能力时，手动下载 ZIP 并解压，把内层 `guide-ai-development` 文件夹交给 Agent。只复制 SKILL.md 会漏掉模板和脚本。

### 长期使用

```text
请检查 https://github.com/Cllent7/ai-dev-workflow-skill 中的 guide-ai-development 子目录。
确认文件与用途后，把整个子目录作为用户级 Skill 安装到当前客户端支持的位置。
如果已有同名版本，先显示版本和差异，不要覆盖。不要改业务代码、全局 AGENTS.md 或启用云端归档。
最后告诉我实际安装位置、来源提交和如何验证可用。
```

支持本地技能目录的 Codex 用户可以选择 `$HOME/.agents/skills/guide-ai-development/SKILL.md`，或仅在一个项目内使用 `.agents/skills/guide-ai-development/SKILL.md`。两种位置选其一。详见 [Codex 文档](https://developers.openai.com/codex/skills/)。其他 Agent 可直接阅读入口并按需读引用文件。

安装后在新窗口试用以下指令。

```text
$guide-ai-development 只读检查当前项目。告诉我从哪个版本继续，哪几项不能动，下一步最值得验证什么。
```

若客户端没有识别该名称，指定完整 SKILL.md 路径即可。上面的下载入口跟随 main。长期项目请记录已审阅的提交，后续按该版本取用，升级前先比较差异。

## 适用场景

| 你正在做什么 | 可以直接对 Agent 说 | 最小交付 |
|---|---|---|
| 新项目只有一个想法 | 先确认用户和核心动作，选最大的风险做一个低成本实验。 | 一句话目标、对照方案和判断标准 |
| 接手做了一半的项目 | 比较正式工程、开发副本和旧报告，先不要改。 | 版本差异与待确认项 |
| 小修或调参 | 只修这个问题，检查相关行为有没有退化。 | 差异、自审与定向复测 |
| 跨窗口分工 | 把已确认的部分写成执行单，给下一窗口一条提示词。 | 任务号、基准、可改范围、保留项 |
| 修改核心逻辑或数据 | 先做候选，再请独立审查者复现关键流程。 | 审查发现、回归证据、恢复方法 |
| 阶段交付 | 对照正式入口复测，只归档已确认的成果。 | 验收状态、下一步、可选知识卡 |

一次性问答无需建档。项目已有等价记录时沿用原件。若只需一页，选 [轻量单页](guide-ai-development/assets/project/轻量单页.md)。多人协作或跨阶段时再按需拆成 [当前状态](guide-ai-development/assets/project/STATUS.md)、[验收基线](guide-ai-development/assets/project/BASELINE.md) 和 [执行单](guide-ai-development/assets/project/TASK.md)。

### 示例：只改显示，不改数据

1. 策划窗口记录当前版本已经验收的计算规则，限定本轮只调整结果排版。
2. 执行窗口在独立候选中调整显示，保留相同输入下的新旧结果。
3. 审查窗口同时核对原始数值、舍入方式和边界输入，避免界面调整改变了计算。
4. 只更新已获认可的部分。推广、合并和发布分别确认。

## 个人知识库

| 使用模式 | 需要准备什么 | 何时访问个人知识库 |
|---|---|---|
| 默认使用 | 下载 Skill | 不访问 |
| 只生成草稿 | 提供阶段成果 | 不访问，先看 Markdown 草稿 |
| 私有归档 | 自己的配置、已授权的连接与允许目录 | 仅指定阶段或明确归档时 |

**公开仓库里只放通用规则和空白模板。** 每个人把 [配置示例](guide-ai-development/assets/archive.example.json) 复制到仓库外自己的私有位置，填写自己的目标与范围。不要把真实配置、凭据、客户资料或私人笔记提交到本仓库。无需 Fork 或改动公共 Skill。

### 换 Agent 时需要重新连接吗？

普通开发只要能访问业务项目和协作规则。新 Agent 要归档时，检查它是否已经拥有目标私有仓库的读写权限。已有权限就指定配置位置。没有权限可先生成 Markdown，让原来的 Agent 归档。想让新 Agent 直接写入时再单独授权，无需连接 Obsidian 客户端。

仅处理归档任务时，优先用你明确指定的配置，其次用个人规则记录的位置，最后尝试用户目录下的 `.config/guide-ai-development/archive.json`。新设备不一定有这份文件。找不到就只出草稿。配置文件本身不授予权限。详见 [位置与权限说明](guide-ai-development/references/archive.md)。

先试一次草稿模式。

```text
$guide-ai-development 把本轮成果整理成一份项目档案和一个可复用案例。区分我的贡献、AI 辅助和未验证项。只展示草稿，不联网。
```

配置好以后，把下面的占位符换成你自己的信息。

```text
$guide-ai-development 使用我指定的私有配置 <配置位置>，为 <项目名和阶段> 归档。
这次仅允许在配置指定的私有仓库和目录内更新本项目档案、相关技术卡和必要索引。
先查旧记录并去重，保留其他内容，写完回读并给我链接。连接失败就记录待同步，继续其他工作。
```

这里的配置由 Agent 读取，没有后台进程。项目工程决定当前版本和验收事实，知识库保存摘要和可迁移经验。GitHub 上写入成功后，设备端仍需通过自己的同步方式拉取，才能在本地 Obsidian 看到。详见 [归档规则](guide-ai-development/references/archive.md)。

## 可选检查

只阅读文档不需要 Node.js。要运行范围演示，请先审阅脚本，再在本仓库根目录使用 Git 和 Node.js 22。

```sh
node guide-ai-development/scripts/demo.cjs
```

演示新建临时 Git 仓库并保留路径。预期四次内部检查依次返回 `2 / 0 / 0 / 1`，依次表示过期任务、正常改动、范围内行为回退、修改锁定文件。第三次要靠额外断言才能发现错误。全部符合预期时演示进程返回 0。

[范围检查说明](guide-ai-development/references/scope.md) · [独立审查](guide-ai-development/references/review.md) · [交付记录](guide-ai-development/assets/project/交付报告模板.md)

本包不自动启用合并拦截、发布或定时同步。把检查接入项目的测试流程后，再以实际运行结果判断。

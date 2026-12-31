# AI 协作开发工作流

一套给独立开发者和小团队用的中文 Agent Skill。它帮你和 AI 先说清楚要做什么、哪些功能要保留，再把决定写进项目，方便换窗口或换 Agent 时接着做。

## 第一次用，发一条消息就行

**[打开通用启动文件 START.md](START.md)** · [查看 Markdown 原文](https://raw.githubusercontent.com/Cllent7/ai-dev-workflow-skill/main/START.md) · [下载完整工具包 ZIP](https://github.com/Cllent7/ai-dev-workflow-skill/archive/refs/heads/main.zip)

在你准备开发的项目里打开能联网的 AI，复制下面这段话。

```text
请阅读 https://github.com/Cllent7/ai-dev-workflow-skill/blob/main/START.md
按照这份指南启动我的开发工作流。先了解当前项目，只问还不清楚的关键问题。
推荐一种适合我的工作方式，说明第一步，等我确认后再安装或修改文件。
```

如果 AI 打不开链接，就把 `START.md` 作为附件发给它，说「按照这个文件启动我的开发工作流」。第一次试用无需安装，也不用连接个人知识库。

## 什么时候用？

| 你的情况 | AI 可以帮你做什么 |
|---|---|
| 只有一个想法 | 比较几个方向，先用小样验证最不确定的部分 |
| 项目已经做了一半 | 核对当前版本，列出已验收的功能和本次能改的范围 |
| 准备换窗口或换 Agent | 把关键决定、放弃旧方案的原因和下一步整理成交接记录 |
| 准备验收 | 对照代码改动和测试结果，指出旧功能有没有退化、哪些还没测 |

## 需要时再看

[按场景复制提示词](guide-ai-development/references/windows.md) · [工作流手册](guide-ai-development/references/workflow.md) · [代码审查](guide-ai-development/references/review.md) · [可选的知识库归档](guide-ai-development/references/archive.md) · [Skill 入口](guide-ai-development/SKILL.md)

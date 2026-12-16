---
name: relay-atlas-submit
description: 为接力集制作一份作品或勘误草稿，按需将指定的工具轨迹整理成统计摘要。Prepare a local Relay Atlas contribution or correction and optionally summarize a user-selected tool trace. This skill has no upload command.
---

# 接力集投稿 · Relay Atlas

使用本目录的 scripts/submit.mjs，Node.js 24，无需登录。全程在本机准备草稿。

1. 询问题目和一个具体细节，已有信息不重复询问。根据用户自愿提供的公开链接、年代、署名意愿整理 JSON，字段见 README.md。默认不公开署名。缺少授权、来源或年代时标明待核实，不补造。
2. 执行 `node scripts/submit.mjs draft INPUT.json --out DRAFT.json`。只在用户点名要求总结指定文件时追加 `--trace PATH`。不要扫描整个会话目录，不上传文件，不把原始调用或回执写入公开内容。输出不可覆盖。
3. 让用户检查草稿。只有用户选择分享的内容才适合填进 https://relay-atlas.leonliuzx.chatgpt.site/#start 。地点、署名、网页预审和发表授权需在网页单独确认。草稿编号只用于本地识别。提交成功以网站生成的私密回执为准。请勿将草稿或日志提交至公开 Issue。

Use the same steps for English contributions, with `--lang en` before the subcommand. Collect a subject and one observation, preserve uncertainty and keep credit private by default. Never read unrelated sessions. Summarize a specific tool log only on request. Preview and stop locally. Direct the author to the web form to choose credit, permissions and review visibility.

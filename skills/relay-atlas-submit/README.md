# 在本机整理一份投稿 · Draft a contribution

[在线投稿](https://relay-atlas.leonliuzx.chatgpt.site/#start) · [Submit online](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en#start)

网页投稿无需安装。希望 Codex 帮忙整理时，在仓库根目录执行下列命令。已有同名 Skill 时请先比较版本，命令会保留已安装的文件。

The skill is optional. Run from the repository root to install it for Codex. This preserves an existing installation. Restart Codex after installation.

~~~sh
dest="${CODEX_HOME:-$HOME/.codex}/skills/relay-atlas-submit"
mkdir -p "$(dirname "$dest")"
if [ ! -e "$dest" ]; then cp -R skills/relay-atlas-submit "$dest"; else echo 'Already installed'; fi
~~~

可以直接说「用 $relay-atlas-submit 整理我的校园作品。先给我看草稿，不要上传。」也可进入本目录，用 Node.js 24 运行以下示例。

You can ask Codex to prepare a local draft or run this example in the skill directory with Node.js 24.

~~~sh
node scripts/submit.mjs draft example.json --out draft.json
node scripts/submit.mjs --lang en preview draft.json
~~~

输入示例见 [example.json](example.json)。必填 subject 和 note。可选 source 为原作公开链接、era 为年代、credit 为署名选择。选择「用昵称署名」时填写 nick。署名和地点以网页确认内容为准。草稿不能当作投稿回执。

写入草稿时可另加 `--trace PATH`，只处理你主动选择的单个 JSON 或 JSONL 文件，最多 32 MiB。仅统计操作类别、顺序和粗略用时。即使没有原文，罕见操作仍可能暴露身份。请人工复查。

Only subject and note are required. Optionally include a public source URL, era and credit preference. The optional `--trace PATH` summarizes one selected JSON or JSONL file up to 32 MiB. Rare combinations can identify people. Check the output yourself. Transfer only approved fields to the web form. Local drafts are never sent and do not count as receipts.

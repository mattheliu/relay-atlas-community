import { packet, origin, validId } from '../skills/relay-atlas-submit/scripts/packet.mjs'
import { describeTrace, summarize, maxBytes } from '../skills/relay-atlas-submit/scripts/trace.mjs'
const $ = (id) => document.getElementById(id)
export function intake({ display, body, link, href, icon, load }) {
  display('read', '接力集')
  body.innerHTML =
    '<div class="overline">接力集　/　投稿方式</div><h2 id="dt">留下一笔</h2>' +
    '<p>一个原作链接、一条记忆或一次纠错都可以。你决定怎么署名，也可以暂不展示。</p>' +
    '<section class="take-route"><i>01</i><div><h3>在网页填一张接力单</h3><p>不需要 GitHub 账号。选好地点或作品，写一件具体的事。保存带编号的文件，交给整理人。</p><div class="flow">' +
    link('start', '写接力单 ' + icon('arrow'), 'small-btn') +
    link('submit', '补录作品') +
    '</div>' +
    '<label class="link pickup" for="loadTicket">打开已有的接力单 ↓</label><input id="loadTicket" type="file" accept=".json,application/json" class="filetarget"><p class="error" id="badfile" role="alert"></p></div></section>' +
    '<section class="take-route"><i>02</i><div><h3>交给 Codex 整理</h3><p>安装投稿 Skill 后，把作品链接和你的说明发给 Codex。默认先在本地预览，过程摘要自愿附加。</p>' +
    '<blockquote>用 $relay-atlas-submit 整理我的校园作品。先给我看接力单，暂不上传。</blockquote><div class="flow">' +
    href(origin + '/tree/main/skills/relay-atlas-submit', '查看 Skill') +
    href(origin + '/blob/main/skills/relay-atlas-submit/README.md', '安装与示例') +
    '</div></div></section>' +
    link('open', '开源共建')
  const input = $('loadTicket')
  input.onchange = async () => {
    const f = input.files[0]
    input.value = ''
    if (!f) return
    try {
      if (f.size > 64000) throw Error()
      const row = JSON.parse(await f.text())
      if (!validId(row?.id)) throw Error()
      if (input.isConnected) load(packet(row))
    } catch {
      if (input.isConnected)
        $('badfile').textContent = '请选带 JL 编号的 JSON 接力单。原始轨迹请在填写时另选。'
    }
  }
}
export const traceHTML =
  '<details class="attach"><summary>附上脱敏过程摘要 <small>选填</small></summary>' +
  '<p class="muted">只选本次创作的 JSON 或 JSONL 文件，最多 32 MiB。仅在本机统计工具类别、先后次序和时间区间。对话、参数、路径和返回值不会附上。</p>' +
  '<label class="link pickup" for="selectTrace">选择本地轨迹 ↑</label><input type="file" id="selectTrace" accept=".json,.jsonl,.ndjson,application/json" class="filetarget">' +
  '<p id="traceResult" aria-live="polite"></p><div id="traceActions" hidden><button type="button" class="link" id="keepTrace">附上这份摘要</button><button type="button" class="link" id="dropTrace">移除</button></div></details><p id="traceKept" hidden></p>'
export function attachTrace(form) {
  const input = $('selectTrace'),
    result = $('traceResult'),
    actions = $('traceActions'),
    keep = $('keepTrace'),
    badge = $('traceKept')
  const submit = form.querySelector('button[type="submit"]')
  let summary,
    attached,
    version = 0
  const reset = () => {
    version++
    summary = attached = undefined
    input.value = ''
    result.textContent = ''
    actions.hidden = badge.hidden = true
    keep.hidden = false
    submit.disabled = false
  }
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    reset()
    const token = version
    result.textContent = '正在本机统计…'
    submit.disabled = true
    try {
      if (file.size > maxBytes) throw Error()
      const raw = await file.text()
      if (version !== token || !form.isConnected) return
      summary = summarize(raw)
      result.textContent = describeTrace(summary) + '\n仅预览，尚未附上。少见的操作组合仍可能被认出。'
      actions.hidden = false
    } catch {
      result.textContent = '没有附上。请检查文件大小与格式，或跳过此项。'
    } finally {
      if (token === version) submit.disabled = false
    }
  }
  keep.onclick = () => {
    if (!summary) return
    attached = summary
    keep.hidden = true
    badge.hidden = false
    badge.textContent = '已附上过程摘要，可展开移除。'
    result.textContent = describeTrace(summary)
  }
  $('dropTrace').onclick = reset
  return () => (attached ? { trace: attached } : {})
}

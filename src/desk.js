import { peerDevice } from './peers.js'
import { tr } from './locale.js'
const $ = (id) => document.getElementById(id)
const stored = (k) => {
  try {
    return localStorage.getItem('relay.' + k) || ''
  } catch {
    return ''
  }
}
const set = (k, v) => {
  try {
    localStorage.setItem('relay.' + k, v)
  } catch {}
}
const policy = '本机以随机标识记录偏好、分配和评审。清除浏览器数据会失去管理入口。'
const areas = { campus: '校园', street: '街巷', heritage: '古建', transit: '交通', fiction: '想象' }
const urgency = {
  late: '已满 72 小时，仍需核对',
  quiet: '已满 24 小时，还没人看过',
  open: '等你核对',
  ready: '已达标，等待维护者复核',
}
const status = {
  queued: '已收件',
  review: '同行评审中',
  declined: '本次未采纳',
  published: '已上图',
  accepted: '已采纳，仅供整理',
}
const tags = {
  location: '地点或朝向',
  date: '年代或版本',
  source: '原始出处',
  credit: '署名与授权',
  link: '作品链接',
}
const entries = (obj) =>
  Object.entries(obj)
    .map(([v, label]) => '<option value="' + v + '">' + label + '</option>')
    .join('')
export const topicSelect =
  '<label>作品题材（用于匹配评审）<select name="topic"><option value="">按地点和标题匹配</option>' +
  entries(areas) +
  '</select></label>'
export const watchOption =
  '<label class="checkline"><input type="checkbox" name="watch"><span>在此浏览器接收进度提醒。只记编号与状态，查询码请自行保管。</span></label>'
export function extraBallot(archive) {
  return (
    (!archive
      ? '<label>给作者的提示（选填）<select name="advice"><option value="">不发送提示</option>' +
        entries(tags) +
        '</select></label><p class="muted">作者只能看到你选择的问题类别，看不到你的理由和投票选择。</p>'
      : '') +
    '<label class="peer-check"><input type="checkbox" name="credit"><span>愿意在核实后公开评审昵称和作品名</span></label><label id="byline" hidden>评审昵称<input name="nick" type="text" maxlength="22" autocomplete="off"></label><p class="muted">默认匿名。可在「我的评审」撤下署名。' +
    policy +
    '</p>'
  )
}
export function connectBallot(f, mine) {
  f.credit.checked = !!mine?.nick
  f.nick.value = mine?.nick || ''
  f.credit.onchange = () => {
    $('byline').hidden = !f.credit.checked
    f.nick.required = f.credit.checked
  }
  f.credit.onchange()
  if (f.advice) f.advice.value = mine?.advice || ''
}
async function desk(action = 'read', fields = {}) {
  const key = peerDevice()
  if (!key) throw Error()
  const r = await fetch('/api/desk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, action, ...fields }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw Error()
  return r.json()
}
export function remember() {
  set('watching', 'yes')
}
function fingerprint(d) {
  return JSON.stringify([
    d.jobs.map((j) => [j.id, j.cycle, j.phase]),
    d.notices.map((n) => [n.id, n.revision, n.state, n.cycle, n.notice, n.votes]),
  ])
}
function badge(d, seen = false) {
  const mark = fingerprint(d)
  if (seen) set('seen', mark)
  const fresh = (d.jobs.length || d.notices.length) && mark !== stored('seen')
  document
    .querySelectorAll('a[href="#desk"],#planetpanel a[href="#review"]')
    .forEach((a) => a.classList.toggle('unread', !!fresh))
  const hint = $('deskHint')
  if (hint) hint.textContent = fresh ? '有新的邀请或回执消息' : '查看邀请、进度和署名'
}
export function reminders() {
  let loading = false
  async function poll() {
    if (loading || document.hidden || !stored('watching')) return
    loading = true
    try {
      const d = await desk()
      if (
        $('dispatchBoard') &&
        !$('topicForm')?.contains(document.activeElement) &&
        !$('settings')?.open
      ) {
        $('dispatchBoard').dispatchEvent(new CustomEvent('inbox', { detail: d }))
      } else badge(d)
    } catch {
    } finally {
      loading = false
    }
  }
  window.addEventListener('hashchange', poll)
  document.addEventListener('visibilitychange', poll)
  setInterval(poll, 90000)
  poll()
}
export function myDesk({ display, body, link, title, esc, toast }) {
  display('read', '同行评审', 'review')
  body.innerHTML =
    title('我的评审') +
    '<div class="flow desk-links">' +
    link('review', '全部待审') +
    link('track', '查询或撤回') +
    link('people', '署名簿') +
    '</div><div id="dispatchBoard" aria-live="polite">正在读取…</div><p id="dispatchError" role="alert" class="error"></p>'
  const node = $('dispatchBoard')
  let pending = false
  const render = (d) => {
    if (!node.isConnected) return
    badge(d, true)
    const interests = d.topics.filter((t) => !Object.hasOwn(areas, t))
    const assigned = d.jobs
      .map(
        (j) =>
          '<div class="dispatch-row"><div><b>' +
          urgency[j.phase] +
          '</b><div>' +
          link('review/' + j.id, '<span data-verbatim>' + esc(j.name) + '</span>') +
          '</div><small data-verbatim>' +
          esc(j.place) +
          '</small>' +
          (j.need ? '<small> · <span>还需要熟悉题材的评审</span> ' + j.need + '</small>' : '') +
          '</div><button class="link" data-skip="' +
          j.id +
          '" data-round="' +
          j.cycle +
          '">跳过</button></div>',
      )
      .join('')
    const inbox = d.notices
      .map(
        (n) =>
          '<div class="dispatch-row"><div><small>' +
          esc(n.id) +
          '</small><div>' +
          link(
            'track',
            n.request
              ? '请补充依据'
              : n.notice && n.notice !== 'open'
                ? urgency[n.notice]
                : status[n.state],
          ) +
          (n.note ? ' <small>维护者有回复</small>' : '') +
          (n.votes ? ' <small><span>已收意见</span> ' + n.votes + '</small>' : '') +
          '</div></div><button class="link" data-stop="' +
          n.id +
          '">关闭提醒</button></div>',
      )
      .join('')
    const past = d.history
      .map(
        (j) =>
          '<div class="dispatch-row"><div>' +
          (j.state === 'published'
            ? link('work/' + j.id, '<span data-verbatim>' + esc(j.name) + '</span>')
            : ['catalog', 'queued', 'review'].includes(j.state)
              ? link('review/' + j.id, '<span data-verbatim>' + esc(j.name) + '</span>')
              : '<span>等待作者补证</span>') +
          '<div><small>' +
          (j.nick
            ? (j.credited ? '<span>已署名</span>' : '<span>申请署名</span>') +
              ' · <span data-verbatim>' +
              esc(j.nick) +
              '</span>'
            : '匿名评审') +
          '</small></div></div>' +
          (j.nick ? '<button class="link" data-hide="' + j.id + '">撤下署名</button>' : '') +
          '</div>',
      )
      .join('')
    node.innerHTML =
      (inbox
        ? '<h3>投稿消息</h3>' + inbox + '<p class="muted">用私密查询码查看具体反馈。</p>'
        : '') +
      '<details id="settings" ' +
      (!d.topics.length ? 'open' : '') +
      '><summary>' +
      (d.topics.length ? '修改熟悉的地点和题材' : '你熟悉哪些地方？') +
      '</summary>' +
      '<form id="topicForm"><label>城市、学校或关键词<input name="places" autocomplete="off" maxlength="230" placeholder="例如，上海、闵行、交大" value="' +
      esc(interests.join(', ')) +
      '"></label><div class="desk-chips">' +
      Object.entries(areas)
        .map(
          ([v, t]) =>
            '<label><input type="checkbox" value="' +
            v +
            '" ' +
            (d.topics.includes(v) ? 'checked' : '') +
            '><span>' +
            t +
            '</span></label>',
        )
        .join('') +
      '</div>' +
      '<p>地点和题材匹配任一项即可。最多选八项，每次最多接五件。没有把握可以跳过。</p><p class="muted">' +
      policy +
      '<span>提醒仅在站内显示。</span></p>' +
      '<div class="flow"><button class="small-btn" type="submit">' +
      (d.topics.length ? '更新偏好' : '开始接收邀请') +
      '</button>' +
      (d.topics.length ? '<button id="quit" type="button" class="link">退出分配</button>' : '') +
      '</div></form></details>' +
      '<h3>待我评审</h3>' +
      (assigned || '<p class="muted">暂时没有匹配的新作。可以先校对已收录的作品。</p>') +
      '<div class="flow">' +
      link('review', '去同行评审') +
      '<button class="link" id="refreshDesk">刷新消息</button></div>' +
      (past
        ? '<h3>我的贡献</h3><p class="muted">上图或校对获确认后，已授权的昵称才会进入署名簿。</p>' +
          past
        : '')
    $('topicForm').onsubmit = (e) => {
      e.preventDefault()
      const terms = e.currentTarget.elements.places.value
        .split(/[,，、;；]/)
        .map((x) => x.trim())
        .filter(Boolean)
      const topics = [
        ...new Set([
          ...terms,
          ...Array.from(e.currentTarget.querySelectorAll('input:checked'), (i) => i.value),
        ]),
      ]
      if (!topics.length || topics.length > 8 || terms.some((t) => t.length < 2 || t.length > 32)) {
        $('dispatchError').textContent = '请选一至八项，关键词每项 2 到 32 字。'
        return
      }
      change('join', { topics })
    }
  }
  async function change(action, fields) {
    if (pending) return
    pending = true
    try {
      const data = await desk(action, fields)
      if (action === 'join') remember()
      if (!node.isConnected) return
      $('dispatchError').textContent = ''
      render(data)
      if (action && action !== 'read') toast('已更新。')
    } catch {
      if (node.isConnected) {
        if (!node.querySelector('details'))
          node.innerHTML = '<button class="link" id="refreshDesk">刷新消息</button>'
        $('dispatchError').textContent = '暂时无法更新。请检查关键词、浏览器存储或稍后重试。'
      }
    } finally {
      pending = false
    }
  }

  node.addEventListener('inbox', (e) => {
    if (!pending) render(e.detail)
  })
  node.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { skip, round, hide, stop } = b.dataset
    if (skip) change('skip', { id: skip, cycle: +round })
    if (hide) change('hide', { id: hide })
    if (stop) change('unwatch', { id: stop })
    if (b.id === 'quit') change('leave')
    if (b.id === 'refreshDesk') change('read')
  }
  change('read')
}
export function feedback(x, k, { post, draw, error, esc, link }) {
  const panel = $('privateReply')
  if (!panel || !['queued', 'review'].includes(x.state)) return
  panel.innerHTML =
    '<div class="feedback">' +
    '<p><span>评审轮次</span> ' +
    x.cycle +
    ' · ' +
    (x.request
      ? '<b>等待补证</b>'
      : x.peer
        ? '<span>' + urgency[x.phase] + '</span>'
        : '<span>仅内部核查</span>') +
    '</p>' +
    (x.message ? '<h3>维护者回复</h3><p data-verbatim>' + esc(x.message) + '</p>' : '') +
    (x.advice?.length
      ? '<p><span>建议核实</span> · ' +
        x.advice.map((t) => '<span>' + tags[t] + '</span>').join(' / ') +
        '</p>'
      : '') +
    (x.peer && !x.request ? '<p><span>已收到的独立意见</span> ' + x.total + '</p>' : '') +
    (x.request
      ? '<h3>请补充依据</h3><p data-verbatim>' +
        esc(x.request) +
        '</p><form id="replyForm"><label>补充说明<textarea name="note" required minlength="6" maxlength="400"></textarea></label>' +
        (x.card
          ? '<label>更正作品链接（选填）<input type="url" name="url" placeholder="https://"></label>'
          : '') +
        '<label class="peer-check"><input type="checkbox" name="consent" required><span>确认按原授权范围重新送审。旧票和旧评审署名清空，编号不变。</span></label><button class="small-btn">补充并重新送审</button></form>'
      : !x.peer && x.card
        ? '<details><summary>邀请大家参与网页评审</summary><p data-verbatim>' +
          esc([x.card.name, x.card.place, x.card.url].join(' · ')) +
          '</p><form id="optIn"><label class="peer-check"><input type="checkbox" required><span>同意立即公开以上三项，重新开启网页评审。</span></label><button class="small-btn">确认开放预审</button></form></details>'
        : '') +
    '<div class="flow">' +
    (!x.watching ? '<button class="link" id="watchHere">在此浏览器接收提醒</button>' : '') +
    link('desk', '我的评审') +
    '</div></div>'
  const go = async (action, data = {}) => {
    const buttons = panel.querySelectorAll('button')
    buttons.forEach((b) => (b.disabled = true))
    try {
      const updated = await post('revise', {
        action,
        key: k,
        revision: x.revision,
        device: peerDevice(),
        ...data,
      })
      if (updated.watching) remember()
      if (panel.isConnected) {
        error.textContent = ''
        draw(k, updated)
      }
    } catch (e) {
      if (panel.isConnected) {
        error.textContent = e.message
        buttons.forEach((b) => (b.disabled = false))
      }
    }
  }
  if ($('watchHere')) $('watchHere').onclick = () => go('watch')
  if ($('optIn'))
    $('optIn').onsubmit = (e) => {
      e.preventDefault()
      go('open', { consent: true })
    }
  if ($('replyForm'))
    $('replyForm').onsubmit = (e) => {
      e.preventDefault()
      const f = e.currentTarget.elements
      go('reply', {
        note: f.note.value.trim(),
        url: f.url?.value.trim(),
        consent: f.consent.checked,
      })
    }
}
export async function showCredits(node, esc, link, only = '') {
  if (!node) return
  try {
    const r = await fetch('/api/credits', { cache: 'no-store' })
    if (!r.ok) throw Error()
    const list = (await r.json()).filter((c) => !only || c.id === only)
    if (!node.isConnected || !list.length) return
    node.innerHTML =
      '<h3>评审与校对</h3>' +
      list
        .map(
          (c) =>
            '<div class="dispatch-row"><span data-verbatim>' +
            esc(c.nick) +
            '</span>' +
            (only ? '' : link('work/' + c.id, '<span data-verbatim>' + esc(c.id) + '</span>')) +
            '</div>',
        )
        .join('')
  } catch {
    if (node.isConnected) node.textContent = '暂时无法读取，请稍后重试。'
  }
}

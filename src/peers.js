import { extraBallot, connectBallot, remember } from './desk.js'
import { tr, searchable, english } from './locale.js'

const $ = (id) => document.getElementById(id)
const storageKey = 'atlas.peer.v1'
export function peerDevice() {
  try {
    const previous = localStorage.getItem(storageKey)
    if (/^[0-9a-f]{64}$/.test(previous)) return previous
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, '0'),
    ).join('')
    localStorage.setItem(storageKey, token)
    return localStorage.getItem(storageKey)
  } catch {
    return ''
  }
}
export function reviewRoom({ display, body, title, href, esc, link, baseWorks, toast }) {
  function home() {
    display('read', '接力集')
    body.innerHTML =
      title('同行评审') +
      link(
        'desk',
        '<strong>我的评审</strong><span id="deskHint">查看邀请、进度和署名</span>',
        'desk-jump',
      ) +
      '<p class="peer-lead">你熟悉这座校门、这条路吗？看看原作，留下一条能核实的意见。无需登录。</p>' +
      '<h3>待审新作</h3><div id="pendingList" aria-live="polite">正在读取…</div><div class="flow">' +
      '<button id="morePeers" class="link" hidden>加载更多</button>' +
      link('start', '提交作品') +
      link('about', '评审规则') +
      '</div>' +
      '<hr><h3>校对已收录的作品</h3><p class="muted">核对原作、地点与署名是否对应。校对意见交给整理人，不会自动下架作品。</p>' +
      '<label class="search"><input id="peerSearch" type="search" placeholder="搜作品、地点或作者" aria-label="搜作品、地点或作者"></label><div id="checks"></div><button type="button" id="moreChecks" class="link">查看更多</button>'
    const list = $('pendingList'),
      more = $('morePeers')
    let offset = 0
    async function page() {
      more.disabled = true
      try {
        const response = await fetch('/api/peers?after=' + offset, { cache: 'no-store' })
        if (!response.ok) throw Error()
        const { items, more: next } = await response.json()
        if (!list.isConnected) return
        if (!offset) list.innerHTML = ''
        for (const w of items) {
          list.insertAdjacentHTML(
            'beforeend',
            link(
              'review/' + w.id,
              '<strong data-verbatim>' +
                esc(english() && w.discovered ? w.en : w.name) +
                '</strong><span data-verbatim>' +
                (w.discovered ? (english() ? 'Discovered · ' : '系统发现 · ') : '') +
                esc(english() && w.discovered ? w.placeEn : w.place) +
                ' · ' +
                esc(new URL(w.url).hostname) +
                '</span>',
              'peer-row',
            ),
          )
        }
        offset += items.length
        if (!offset)
          list.innerHTML =
            '<p class="peer-empty">暂时没有待审新作。熟悉下面的地点，也可以先帮忙校对。</p>'
        more.hidden = !next
      } catch {
        list.textContent = '暂时无法读取，请稍后重试。'
        more.hidden = false
      } finally {
        more.disabled = false
      }
    }
    more.onclick = page
    page()
    let shown = 8
    function update() {
      const q = $('peerSearch').value.toLowerCase().trim()
      const found = baseWorks.filter((w) => searchable(w.name, w.author, w.area).includes(q))
      $('checks').innerHTML =
        found
          .slice(0, shown)
          .map((w) =>
            link(
              'review/' + w.id,
              '<strong>' +
                esc(english() && w.discovered ? w.en : w.name) +
                '</strong><span>' +
                esc(w.area) +
                ' · <span data-verbatim>' +
                esc(w.author) +
                '</span></span>',
              'peer-row',
            ),
          )
          .join('') || '<p>没有匹配的作品。</p>'
      $('moreChecks').hidden = found.length <= shown
    }
    $('peerSearch').oninput = () => {
      shown = 8
      update()
    }
    $('moreChecks').onclick = () => {
      shown += 12
      update()
    }
    update()
  }
  async function detail(id) {
    display('read', '同行评审', 'review')
    const w = baseWorks.find((x) => x.id === id)
    const key = peerDevice()
    body.innerHTML =
      '<section id="peerDetail" aria-live="polite"><h2 id="dt">正在读取…</h2></section>'
    const box = $('peerDetail')
    if (!key) {
      box.textContent = '请允许本站保存本机投票标识后再试。'
      return
    }
    async function request(action, opts = {}) {
      const r = await fetch('/api/ballot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, key, ...opts }),
        signal: AbortSignal.timeout(20000),
      })
      if (!r.ok)
        throw Error(
          {
            404: '这份稿件已结束评审或未开放。',
            409: '这份稿件已结束评审或未开放。',
            403: '投稿人应回避本人作品。',
            429: '操作太频繁，请稍后再试。',
            422: '请核对依据和昵称，勿填联系方式或特殊符号。',
          }[r.status] || '暂时无法读取，请稍后重试。',
        )
      return r.json()
    }
    function render(data, editing = false) {
      if (!box.isConnected) return
      const { mine, blocked, card } = data
      const source = w?.url || card.url
      const meta = card?.discovered
        ? '系统发现 · 待评'
        : w
          ? '已收录 · 资料校对'
          : '新投稿 · 独立评审'
      box.innerHTML =
        '<div class="overline">' +
        meta +
        '</div><h2 id="dt" ' +
        (w ? '' : 'data-verbatim') +
        '>' +
        esc(w?.name || (english() && card.discovered ? card.en : card.name)) +
        '</h2>' +
        (w
          ? '<p class="muted">' +
            esc(w.area) +
            ' · <span data-verbatim>' +
            esc(w.author) +
            '</span></p>'
          : '<p data-verbatim>' +
            esc(english() && card.discovered ? card.placeEn : card.place) +
            '</p>') +
        '<div class="flow">' +
        href(source, '查看原作') +
        '<span class="peer-domain" data-verbatim>' +
        esc(new URL(source).hostname) +
        '</span><button class="link" id="copyReview">复制评审链接</button></div>' +
        (w
          ? '<p>' + esc(w.why) + '</p>'
          : card.discovered
            ? '<p class="muted">系统发现的公开外链。请核对地点、作者与授权。</p><div class="flow">' +
              link('work/' + id, '查看项目详情') +
              '</div>'
            : '<p class="muted">该外链来自投稿人，尚未核验。请勿下载或运行不明文件。</p>') +
        '<hr><h3>' +
        (w ? '这条收录准确吗？' : '你建议把它放上地图吗？') +
        '</h3>' +
        '<div id="peerState"></div><p role="alert" id="voteProblem" class="error"></p>'
      $('copyReview').onclick = async () => {
        try {
          await navigator.clipboard.writeText(location.origin + '/#review/' + id)
          toast('已复制。')
        } catch {
          toast('可复制浏览器地址分享。')
        }
      }
      const state = $('peerState'),
        problem = $('voteProblem')
      if (blocked) {
        state.innerHTML =
          '<p>投稿人应回避本人作品。</p><div class="flow">' +
          link('review', '评审其他作品') +
          '</div>'
        return
      }
      const act = async (action, payload) => {
        const controls = state.querySelectorAll('button')
        controls.forEach((b) => (b.disabled = true))
        try {
          const next = await request(action, { ...payload, cycle: data.cycle })
          remember()
          if (!state.isConnected) return
          render(next)
          toast(action === 'undo' ? '已撤票。' : '已记录你的评审。')
        } catch (e) {
          problem.textContent = e.name === 'Error' ? e.message : '暂时无法读取，请稍后重试。'
          controls.forEach((b) => (b.disabled = false))
        }
      }
      if (mine && !editing) {
        state.innerHTML =
          '<div class="peer-summary"><b>' +
          (mine.choice === 'yes' ? '你投了赞成票' : '你投了反对票') +
          '</b><p data-verbatim>' +
          esc(mine.reason) +
          '</p><div class="peer-counts"><span><b>' +
          data.yes +
          '</b> 赞成</span><span><b>' +
          data.no +
          '</b> 反对</span><span><b>' +
          data.familiar +
          '</b> 熟悉题材</span></div></div>' +
          '<div class="flow"><button class="link" id="editBallot">修改评审</button><button id="undoBallot" class="link">撤票</button>' +
          link('desk', '我的评审') +
          link('review', '评审其他作品', 'small-btn') +
          '</div>'
        $('editBallot').onclick = () => render(data, true)
        $('undoBallot').onclick = () => act('undo', {})
        return
      }
      state.innerHTML =
        '<form id="ballot"><div class="peer-options"><label><input type="radio" name="choice" value="yes" required><span>赞成</span></label><label><input type="radio" name="choice" value="no" required><span>反对</span></label></div>' +
        '<label>你的依据<textarea required name="reason" minlength="6" maxlength="240" placeholder="例如，原帖照片中的钟楼位于图书馆北侧。"></textarea></label>' +
        '<label class="peer-check"><input type="checkbox" name="familiar"><span>我熟悉这个地点、年代或题材</span></label>' +
        extraBallot(!!w) +
        '<label class="peer-check"><input required type="checkbox" name="independent"><span>我是独立评审，与该作品没有直接利益关系</span></label>' +
        '<p class="muted">投票后显示统计。理由仅供维护者核查并同步到私有仓库。同一浏览器每件作品一票，开放期间可改票或撤票。</p>' +
        '<div class="flow"><button class="accent" type="submit">' +
        (editing ? '保存修改' : '提交评审') +
        '</button>' +
        link('review', '跳过这件') +
        '</div></form>'
      const form = $('ballot'),
        f = form.elements
      connectBallot(f, mine)
      if (mine) {
        f.choice.value = mine.choice
        f.reason.value = mine.reason
        f.familiar.checked = !!mine.familiar
      }
      form.onsubmit = (e) => {
        e.preventDefault()
        act('vote', {
          choice: f.choice.value,
          reason: f.reason.value,
          independent: f.independent.checked,
          credit: f.credit.checked,
          nick: f.nick.value,
          advice: f.advice?.value,
          familiar: f.familiar.checked,
        })
      }
    }
    try {
      render(await request('read'))
    } catch (e) {
      box.innerHTML =
        '<h2 id="dt">同行评审</h2><p>' +
        esc(e.name === 'Error' ? e.message : '暂时无法读取，请稍后重试。') +
        '</p>' +
        link('review', '评审其他作品')
    }
  }
  return (id) => (id ? detail(id) : home())
}

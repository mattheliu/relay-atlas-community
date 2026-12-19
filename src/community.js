import { feedback, topicSelect, watchOption, remember, showCredits } from './desk.js'
import { peerDevice } from './peers.js'
import { tr, english } from './locale.js'
import { traceHTML, attachTrace } from './submission.js'
import { validateMail } from '../web/intake.mjs'
import { coordinate, parseCoord } from './world-index.js'

const $ = (id) => document.getElementById(id)
export const hosted = !!$('community')
export const community = hosted ? JSON.parse($('community').textContent) : []
const order = (w) => (w.pending ? (w.checked === true ? 1 : w.assembly ? 2 : w.live ? 3 : 4) : 0)
export const additions = community
  .slice()
  .sort((a, b) => order(a) - order(b))
  .map((w) => ({
    ...w,
    community: true,
    name: w.discovered && english() ? w.en : w.name,
    originalName: w.name,
    author: w.author || '匿名致谢',
    area: w.discovered && english() ? w.placeEn : w.place,
    kind: w.discovered
      ? w.assembly
        ? '模型试拼'
        : w.medium === 'repository'
          ? '项目仓库'
          : w.medium === 'dataset'
            ? english()
              ? '3D data'
              : '三维数据'
            : w.medium === 'viewer'
              ? english()
                ? '3D model'
                : '三维模型'
              : '项目页面'
      : '共建作品',
    platform: w.pending ? '发现 · 待评' : w.discovered ? '已收录' : '共建作品',
    cat: w.topic === 'campus' ? '高校' : w.topic === 'heritage' ? '古建与历史' : '城市与街区',
    permission: w.assembly ? 'CC BY 4.0' : '',
    why: '',
    pointId: w.discovered && !w.assembly ? w.cityId : 'pin-' + coordinate(w.lat, w.lon),
  }))

const stateText = {
  queued: '已收件，等待分配评审',
  review: '同行评审中',
  accepted: '已采纳，仅供整理',
  published: '已上图',
  declined: '本次未采纳',
  withdrawn: '已撤回',
}
const makeKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
const validKey = (k) => /^[a-f0-9]{64}$/.test(k)
async function post(action, data) {
  let res
  try {
    res = await fetch('/api/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(22000),
    })
    if (res.ok) {
      const value = await res.json()
      if (/^JL-[A-F0-9]{8}$/.test(value.id) && Object.hasOwn(stateText, value.state)) return value
    }
  } catch {}
  throw Error(
    {
      409: '记录已有变化，请重新查询后再操作。',
      404: '找不到这份回执，请检查查询码。',
      429: '投稿较多，请稍后再试。',
      422: '请核对链接、坐标和署名，删除联系方式或敏感信息。',
    }[res?.status] || '暂时无法确认结果，请用原查询码再查一次。',
  )
}
export function webDesk({ body, display, link, title, esc, href, earth, root, byId, save }) {
  function guide() {
    display('read', '接力集')
    body.innerHTML =
      title('留下一笔') +
      '<p>投稿不需要登录。你可以把自己的作品放上地图，也可以只给评审留一条线索。</p><div class="flow">' +
      link('start', '提交作品', 'small-btn') +
      link('write', '只提线索') +
      link('review', '同行评审') +
      link('desk', '我的评审') +
      link('track', '查询或撤回') +
      link('open', '开源共建') +
      '</div><hr><h3>什么会公开？</h3><p>勾选开放评审后，作品名、地点和链接会先出现在评审页。坐标与署名在通过后展示。说明和过程摘要只给维护者。</p><h3>谁来评审？</h3><p>大家都可以在网页评审。至少三人投票、两人熟悉题材，三分之二赞成后，维护者核对并发布。未开放的稿件只进行内部审核。</p><h3>想改动或撤回？</h3><p>保存好私密查询码。可以查进度、补交材料或撤回。查询码请勿公开。</p><div class="flow">' +
      link('track', '查询或撤回') +
      link('about', '共建手册') +
      '</div>'
  }
  function listing(w) {
    if (w.discovered) {
      const en = english()
      display('read', en ? 'World map' : '世界地图', 'earth/' + w.pointId)
      const btn = (u, n) =>
        '<a class="primary-launch" href="' +
        esc(u) +
        '" ' +
        (u.startsWith('/') ? '' : 'target="_blank" rel="noopener noreferrer"') +
        '>' +
        esc(n) +
        '</a>'
      const kind =
        w.medium === 'repository'
          ? en
            ? 'Public repository'
            : '公开仓库'
          : w.medium === 'service'
            ? en
              ? 'Scene service'
              : '三维服务'
            : w.medium === 'viewer'
              ? en
                ? 'Model metadata'
                : '模型资料'
              : w.medium === 'dataset'
                ? en
                  ? 'Data source'
                  : '数据来源'
                : en
                  ? 'Source page'
                  : '项目原页'
      const note = en ? w.testNoteEn : w.testNote
      const proof =
        w.checked === true
          ? en
            ? 'Opened and tested in a desktop browser.'
            : '已在桌面浏览器实测交互。'
          : note
            ? ''
            : en
              ? 'Source-linked experience. Full loading was not verified.'
              : '来自原站，尚未确认完整加载。'
      body.innerHTML =
        '<div class="overline discovery-label">' +
        (w.pending
          ? en
            ? 'Discovered · In review'
            : '系统发现 · 待评'
          : en
            ? 'Listed'
            : '已收录') +
        '</div><h2 id="dt" data-verbatim>' +
        esc(en ? w.en : w.originalName) +
        '</h2><p class="desc" data-verbatim>' +
        esc(en ? w.placeEn : w.place) +
        ' · ' +
        (w.assembly
          ? en
            ? 'Model origin, approximate'
            : '采样原点近似位置'
          : w.locationBasis === 'heritage'
            ? en
              ? 'Heritage site reference point'
              : '遗址参考点'
            : en
              ? 'City-level location'
              : '城市级位置') +
        (w.locationSource
          ? '　' + href(w.locationSource, en ? 'Location source' : '位置依据')
          : '') +
        '</p><p>' +
        (en ? 'Source credit' : '原页署名') +
        '　<span data-verbatim>' +
        esc(w.author) +
        '</span></p>' +
        (w.model
          ? '<p data-verbatim>' +
            esc(w.model) +
            '　' +
            href(w.modelSource, en ? 'How it was made' : '制作依据') +
            '</p>'
          : '') +
        '<div class="flow">' +
        (w.offline ? href(w.offline, en ? 'Download offline HTML' : '下载离线漫游网页') : '') +
        (w.assembly
          ? btn(
              '/world/' + w.assembly + '?lang=' + (en ? 'en' : 'zh'),
              en ? 'Explore buildings' : '进入试拼',
            )
          : w.live
            ? btn(
                w.live,
                w.medium === 'viewer'
                  ? en
                    ? 'View model'
                    : '查看模型'
                  : w.medium === 'service'
                    ? en
                      ? 'Explore scene'
                      : '打开场景'
                    : en
                      ? 'Open experience'
                      : '直接体验',
              )
            : '') +
        (w.live === w.url ? '' : href(w.url, kind)) +
        '</div>' +
        '<p class="muted">' +
        (w.assembly
          ? en
            ? 'Local origin and triangulated buildings. CC BY 4.0.'
            : '采用局部原点，建筑已三角化。CC BY 4.0。'
          : w.live
            ? proof + (note ? (en && proof ? ' ' : '') + esc(note) : '')
            : w.offline
              ? en
                ? 'Save the HTML file and open it in a WebGL 2 browser.'
                : '保存作者提供的 HTML，用支持 WebGL 2 的浏览器打开。'
              : en
                ? 'No verified online experience.'
                : '尚无已核实的在线体验。') +
        '</p><hr><p class="muted">' +
        (en
          ? 'Found through public sources. This listing does not imply that the creator submitted or licensed the work.'
          : '来源为公开检索。原作者未以此条目投稿，外链索引不代表授权使用模型。') +
        '</p><div class="flow">' +
        (w.pending
          ? link('review/' + w.id, en ? 'Review this work' : '参与评审', 'small-btn')
          : '') +
        link('earth/' + w.pointId, en ? 'Show on map' : '在地图查看') +
        link('correct/' + w.id, en ? 'Report or request removal' : '纠错或撤下') +
        '</div><div id="workThanks"></div>'
      if (!w.pending) showCredits($('workThanks'), esc, link, w.id)
      return
    }
    display('read', '共建作品', 'earth/' + w.pointId)
    body.innerHTML =
      '<div class="overline">共建作品</div><h2 id="dt" data-verbatim>' +
      esc(w.name) +
      '</h2><p class="desc" data-verbatim>' +
      esc(w.place) +
      '</p><p><span>署名</span>　<span ' +
      (w.author === '匿名致谢' ? '' : 'data-verbatim') +
      '>' +
      esc(w.author) +
      '</span></p><div class="flow">' +
      href(w.url, '打开作品') +
      link('earth/' + w.pointId, '在地图查看', 'small-btn') +
      '</div><hr><p class="muted">作品由投稿人提供，链接指向外部网站。素材权利由原作者保留。</p><div class="flow">' +
      link('write/' + w.id, '接这一棒') +
      link('correct/' + w.id, '纠错或撤下') +
      '</div><div id="workThanks"></div>'
    showCredits($('workThanks'), esc, link, w.id)
  }
  function track(key = '', info = null) {
    display('read', '接力回执', 'collect')
    body.innerHTML =
      title(info ? '投稿回执' : '查询或撤回') +
      link('desk', '我的评审') +
      '<form id="tracking"><label>私密查询码<input name="key" required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" value="' +
      esc(key) +
      '"></label><p class="muted">持码人可以撤稿。请保存到私人位置，不要发在评论里。</p><button class="link" type="submit">查询进度</button></form><p class="error" id="problem" role="alert"></p><section id="progress" aria-live="polite"></section>'
    const form = $('tracking'),
      progress = $('progress'),
      error = $('problem')
    function draw(k, x) {
      progress.innerHTML =
        '<hr><div class="overline">' +
        esc(x.id) +
        '</div><h3 id="status">' +
        stateText[x.state] +
        '</h3>' +
        (x.peer && !x.request && ['queued', 'review'].includes(x.state)
          ? '<div class="flow">' + link('review/' + x.id, '分享评审页') + '</div>'
          : '') +
        '<div id="privateReply"></div>' +
        (x.message && !['queued', 'review'].includes(x.state)
          ? '<h3>维护者回复</h3><p data-verbatim>' + esc(x.message) + '</p>'
          : '') +
        (x.onMap ? '<a class="small-btn" id="findPublished" href="/">在地图查看</a>' : '') +
        (x.state === 'queued'
          ? '<p>已保存到线上收件箱。每小时尝试分配评审，稍后可用查询码查看。</p>'
          : '') +
        '<div class="flow"><button class="small-btn" id="keepReceipt">保存私密回执</button>' +
        (x.state !== 'withdrawn' ? '<button class="link" id="removePost">撤回投稿</button>' : '') +
        '</div>' +
        '<div id="warn" hidden><p>撤回会取消评审并从地图下架，已进入私有 Issue 的记录仍会保留。操作无法撤销。</p><div class="flow"><button class="accent" id="confirmRemove">确认撤回</button><button class="link" id="cancelRemove">取消</button></div></div>'
      feedback(x, k, { post, draw, error, esc, link })
      if (x.onMap)
        $('findPublished').href =
          '/?view=' + x.id + '&lang=' + (english() ? 'en' : 'zh') + '#work/' + x.id
      $('keepReceipt').onclick = () =>
        save(
          x.id + '-private.txt',
          'text/plain',
          'Relay Atlas · ' +
            x.id +
            '\n' +
            location.origin +
            '/#track\n' +
            tr('私密查询码') +
            '\n' +
            k +
            '\n' +
            tr('持码人可以撤稿。请保存到私人位置，不要发在评论里。'),
        )
      if ($('removePost'))
        $('removePost').onclick = () => {
          $('warn').hidden = false
          $('warn').scrollIntoView({ block: 'nearest' })
        }
      $('cancelRemove').onclick = () => {
        $('warn').hidden = true
      }
      $('confirmRemove').onclick = async (e) => {
        const btn = e.currentTarget
        btn.disabled = true
        try {
          const res = await post('withdraw', { key: k })
          if (progress.isConnected) {
            draw(k, res)
            if (additions.some((w) => w.id === res.id)) location.replace('/?removed=1#track')
          }
        } catch (err) {
          error.textContent = err.message
          btn.disabled = false
        }
      }
    }
    form.elements.key.oninput = () => {
      progress.innerHTML = ''
      error.textContent = ''
    }
    form.onsubmit = async (e) => {
      e.preventDefault()
      const k = form.elements.key.value.trim()
      if (!validKey(k)) {
        error.textContent = '找不到这份回执，请检查查询码。'
        return
      }
      error.textContent = ''
      try {
        const result = await post('check', { key: k })
        if (progress.isConnected && form.elements.key.value.trim() === k) draw(k, result)
      } catch (err) {
        error.textContent = err.message
      }
    }
    if (info) draw(key, info)
    else if (new URLSearchParams(location.search).get('removed') === '1')
      progress.textContent = '已撤回'
  }
  function propose(kind, id) {
    const w = byId(id)
    const c = id?.startsWith('@')
      ? earth.point(id.slice(1))
      : w
        ? earth.forWork(w.id)
        : earth.point(id)
    display('entry', '投稿方式', 'collect')
    const map = ['start', 'submit'].includes(kind)
    body.innerHTML =
      title('在线投稿') +
      '<div class="flow intake-links"><span>无需登录</span>' +
      link('track', '查询或撤回') +
      '</div>' +
      '<form id="sendGuest"><div class="modes"><button type="button" id="mapMode">提交作品</button><button type="button" id="privateMode">只提线索</button></div>' +
      '<label>作品名或题目<input name="subject" required maxlength="52" value="' +
      esc(w?.name || '') +
      '"></label>' +
      '<div id="pinFields">' +
      topicSelect +
      '<label>公开地点<input name="place" maxlength="42" placeholder="输入城市名搜索，或写下地点" autocomplete="off" value="' +
      esc(c && !c.free ? (english() && c.english ? c.english : c.name) : '') +
      '"></label>' +
      '<div class="pick-list" id="placesPick"></div><label>地图坐标<input name="pin" maxlength="50" autocomplete="off" value="' +
      esc(c ? coordinate(c.lat, c.lon) : '') +
      '" placeholder="纬度, 经度"></label><small>可用城市中心代替具体位置。请勿填写私人住址。</small></div>' +
      '<label>作品链接<input name="source" type="url" maxlength="380" placeholder="https://" value="' +
      esc(!map && w ? w.url : '') +
      '"></label>' +
      '<div id="creditFields" class="pair"><label>署名方式<select name="credit"><option value="用昵称署名">用昵称署名</option><option value="匿名致谢">匿名致谢</option></select></label><label id="nickBox">公开昵称<input name="nick" autocomplete="off" maxlength="24"></label></div>' +
      '<label>给评审的说明<textarea name="note" required maxlength="400" placeholder="请注明生成模型、制作步骤和出处。实拍全景或扫描请作为资料提交。"></textarea></label>' +
      traceHTML +
      watchOption +
      '<p class="muted">说明与可选摘要仅发给网站及私有仓库评审。只提交有权分享的材料。</p>' +
      '<input name="trap" hidden tabindex="-1" autocomplete="off">' +
      '<div id="publicPreview"><h3>审核后公开的内容</h3><p id="previewCard" data-verbatim></p><label class="checkline"><input type="checkbox" name="consent"><span>我确认作品由 AI 主导建模，有权投稿并同意审核后公开以上内容。</span></label><label class="checkline"><input type="checkbox" name="peer"><span>允许大家先在网页评审。立即公开作品名、地点和链接，暂不显示署名与坐标。</span></label></div>' +
      '<p id="privateText" class="muted">这条线索仅供评审，不在地图上展示。</p><p id="problem" class="error" role="alert"></p><div class="flow"><button type="submit" class="accent">送交评审</button>' +
      link('collect', '投稿方式') +
      '</div></form>'
    const form = $('sendGuest'),
      f = form.elements,
      submit = form.querySelector('[type=submit]'),
      attached = attachTrace(form)
    let publicMode = map,
      key = makeKey(),
      lastAttempt = ''
    const change = () => {
      $('pinFields').hidden = $('creditFields').hidden = $('publicPreview').hidden = !publicMode
      $('privateText').hidden = publicMode
      $('mapMode').setAttribute('aria-pressed', String(publicMode))
      $('privateMode').setAttribute('aria-pressed', String(!publicMode))
      f.place.required = f.pin.required = f.source.required = f.consent.required = publicMode
      f.peer.disabled = !publicMode
      f.pin.disabled = f.place.disabled = f.consent.disabled = !publicMode
      f.nick.required = publicMode && f.credit.value === '用昵称署名'
      $('nickBox').hidden = !f.nick.required
      const pt = parseCoord(f.pin.value)
      $('previewCard').textContent = [
        f.subject.value.trim(),
        f.place.value.trim(),
        pt ? pt.id : '',
        f.source.value.trim(),
        f.nick.required ? f.nick.value.trim() : tr('匿名致谢'),
      ]
        .filter(Boolean)
        .join('\n')
    }
    function selectCity(p) {
      f.place.value = (p.free ? f.place.value : english() && p.english ? p.english : p.name).slice(
        0,
        42,
      )
      f.pin.value = coordinate(p.lat, p.lon)
      $('placesPick').replaceChildren()
      f.peer.checked = f.consent.checked = false
      change()
    }
    f.place.oninput = () => {
      if (!c) f.pin.value = ''
      const names = earth
        .find(f.place.value)
        .filter((p) => !p.w && !p.free)
        .slice(0, 5)
      const list = $('placesPick')
      list.innerHTML = names
        .map(
          (p, i) =>
            '<button type="button" data-n="' +
            i +
            '">' +
            esc(english() && p.english ? p.english : p.name) +
            ' · ' +
            esc(p.code || '') +
            '　' +
            coordinate(p.lat, p.lon) +
            '</button>',
        )
        .join('')
      list
        .querySelectorAll('button')
        .forEach((b) => (b.onclick = () => selectCity(names[+b.dataset.n])))
    }
    f.pin.oninput = () => {
      $('placesPick').replaceChildren()
    }
    form.oninput = (e) => {
      if (['subject', 'place', 'pin', 'credit', 'nick', 'source'].includes(e.target.name))
        f.peer.checked = f.consent.checked = false
      change()
    }
    $('mapMode').onclick = () => {
      publicMode = true
      change()
    }
    $('privateMode').onclick = () => {
      publicMode = false
      f.peer.checked = f.consent.checked = false
      change()
    }
    change()
    form.addEventListener('update-language', change)
    form.onsubmit = async (e) => {
      e.preventDefault()
      const button = submit
      const pt = parseCoord(f.pin.value)
      const value = {
        submit: true,
        trap: f.trap.value,
        peer: publicMode && f.peer.checked,
        device: publicMode || f.watch.checked ? peerDevice() : undefined,
        watch: f.watch.checked,
        topic: f.topic.value,
        consent: publicMode && f.consent.checked,
        place: f.place.value,
        point: publicMode && pt ? { lat: pt.lat, lon: pt.lon } : null,
        entry: {
          subject: f.subject.value,
          note: f.note.value,
          source: f.source.value,
          nick: publicMode ? f.nick.value : '',
          credit: publicMode ? f.credit.value : '先不公开',
          role: publicMode ? '做模型' : kind === 'correct' ? '校对细节' : '补充记忆',
          work: w?.id || '',
          ...attached(),
        },
      }
      if ((value.peer || value.watch) && !value.device) {
        $('problem').textContent = '请允许本站保存本机投票标识后再试。'
        return
      }
      if (publicMode && !pt) {
        $('problem').textContent = '请选择城市或填写有效的纬度、经度。'
        return
      }
      try {
        validateMail(value)
      } catch {
        $('problem').textContent = '请核对链接、坐标和署名，删除联系方式或敏感信息。'
        return
      }
      const payload = JSON.stringify(value)
      if (lastAttempt && payload !== lastAttempt) key = makeKey()
      lastAttempt = payload
      button.disabled = true
      button.textContent = '正在送交…'
      const error = $('problem')
      try {
        const res = await post('submit', { ...value, key })
        if (!form.isConnected) return
        history.replaceState(null, '', '#track')
        if (res.watching) remember()
        track(key, res)
      } catch (err) {
        error.textContent = err.message
        if (err.message.startsWith('暂时')) error.textContent += ' ' + key
        button.disabled = false
        button.textContent = '送交评审'
      }
    }
  }
  return { guide, propose, listing, track }
}

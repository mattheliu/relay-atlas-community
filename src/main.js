import { myDesk, reminders, showCredits } from './desk.js'
import { openCommunity } from './open.js'
import { reviewRoom } from './peers.js'
import { localized, englishTrace } from '../skills/relay-atlas-submit/scripts/language.mjs'
import { tr, english, initLocale, localeButton, searchable } from './locale.js'
import { intake, traceHTML, attachTrace } from './submission.js'
import { describeTrace } from '../skills/relay-atlas-submit/scripts/trace.mjs'
import { earthMap } from './earth.js'
import { chinaMap } from './china.js'
import { invitation } from './print.js'
import { createStage } from './stage.js'
import { regions, groupFor } from './regions.js'
import baseWorks from '../data/works.json'
import { webDesk, hosted, additions } from './community.js'
import references from '../data/references.json'
const astra = (w) =>
  w.model === 'GPT-6.3 Astra' ||
  (!w.community && /6[.]3[ -]*astra|astra[ -]*6[.]3/i.test(w.evidence))
const works = [...additions, ...baseWorks].sort((a, b) => Number(astra(b)) - Number(astra(a)))
const $ = (id) => document.getElementById(id)
const narrow = matchMedia('(max-width: 760px), (max-aspect-ratio: 23/25)')
const esc = (s) =>
  String(s ?? '').replace(
    /[<>"'&]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' })[c],
  )
const icon = (id) => '<svg class="ic" aria-hidden="true"><use href="#' + id + '"/></svg>'
const join = (list, fn) => list.map(fn).join('')
const num = (i) => String(i + 1).padStart(2, '0')
document.querySelectorAll('.total').forEach((e) => (e.textContent = works.length))
function relief() {
  let paths = ''
  for (let [x, y, turn] of [
    [-79, -132, 1],
    [1465, 939, 1],
    [1579, -163, -1],
    [126, 1096, -1],
  ]) {
    for (let j = 0; j < 31; j++) {
      let d = ''
      for (let i = 0; i <= 200; i++) {
        const a = (i * Math.PI) / 100,
          r =
            (111 + j * 18.7) *
            (1 +
              0.135 * Math.sin(4 * a + j * 0.045) +
              0.045 * Math.cos(8 * a - j * 0.087) +
              0.024 * Math.sin(13 * a))
        d +=
          (i ? 'L' : 'M') +
          (x + r * Math.cos(a) * 1.36).toFixed(1) +
          ' ' +
          (y + r * Math.sin(a) * turn * 0.71).toFixed(1)
      }
      paths += '<path d="' + d + 'Z" opacity="' + (j % 5 === 0 ? 1 : 0.59) + '"/>'
    }
  }
  $('contour').innerHTML = paths
}
relief()
$('pins').innerHTML = join(
  regions,
  (r, i) =>
    '<div class="guide"></div><a class="pin" href="#area/' +
    r.id +
    '" aria-label="' +
    r.name +
    '片区"><i>' +
    num(i) +
    '</i>' +
    r.name +
    '</a>',
)
const pins = [...document.querySelectorAll('.pin')],
  guides = [...document.querySelectorAll('.guide')]
const bounded = (value, min, max) => Math.min(Math.max(value, min), max)
function label(points, k, angle = 0) {
  const w = $('stage').clientWidth,
    h = $('stage').clientHeight,
    unit = Math.min(w / 20.8, h / 14.2)
  $('needle').setAttribute('transform', 'rotate(' + -angle * 57.296 + ')')
  const busy = []
  points.forEach(([x, y], i) => {
    const r = regions[i],
      l = pins[i],
      g = guides[i]
    const fw = narrow.matches ? 34 : 48,
      fh = 17,
      dir = x > w * 0.52 ? 1 : -1
    let [dx, dy] = r.label
    if (Math.abs(angle) > 0.3) dx = dir * 1.45
    let endX = bounded(x + dx * unit, fw, w - fw),
      endY = bounded(y + dy * unit, fh, h - fh)
    if (narrow.matches) endY += Math.sign(dy) * 8
    for (let j = 0; j < 7; j++) {
      if (
        busy.some(([x, y]) => Math.abs(x - endX) < fw * 2 + 3 && Math.abs(y - endY) < fh * 2 + 8)
      ) {
        endY = bounded(endY + (endY > h - 60 ? -1 : 1) * (fh * 2 + 8), fh, h - fh)
      } else break
    }
    l.hidden = g.hidden = x < 0 || y < 0 || x > w || y > h
    if (l.hidden) return
    busy.push([endX, endY])
    l.style.left = endX + 'px'
    l.style.top = endY + 'px'
    Object.assign(g.style, {
      left: x + 'px',
      top: y + 'px',
      width: Math.hypot(endX - x, endY - y) + 'px',
      transform: 'rotate(' + Math.atan2(endY - y, endX - x) + 'rad)',
    })
  })
}
const world = $('world')
let stage
let stageStarted = false
function initIsland() {
  if (stageStarted) return
  stageStarted = true
  try {
    stage = createStage(world, regions, label)
    $('poster').hidden = true
  } catch (err) {
    console.warn('显示静态地图', err.message)
    world.hidden = true
    $('helper').textContent = '静态地图 · 点击片区查看作品'
    for (const id of ['smaller', 'larger', 'reset']) $(id).hidden = true
    new ResizeObserver(() => {
      const w = $('stage').clientWidth,
        h = $('stage').clientHeight,
        u = Math.min(w / 20.8, h / 14.2)
      label(
        regions.map(({ at: [x, y, z] }) => [
          w / 2 + u * x,
          h / 2 - u * (0.825 * y - 0.565 * z - 0.53),
        ]),
        1,
      )
    }).observe($('stage'))
  }
  if (narrow.matches && stage) $('helper').textContent = '拖动旋转　双指缩放'
}
$('smaller').onclick = () =>
  earthActive ? earth.zoom(0.78) : geoActive ? atlas.zoom(0.78) : stage?.zoom(0.8)
$('larger').onclick = () =>
  earthActive ? earth.zoom(1.45) : geoActive ? atlas.zoom(1.45) : stage?.zoom(1.25)
$('reset').onclick = () =>
  earthActive ? earth.reset() : geoActive ? atlas.reset() : stage?.reset()

world.addEventListener('spot', (ev) => (location.hash = 'area/' + ev.detail))
import { actions, creditChoices, zones, validate, makeId } from './records.js'
import credits from '../data/credits.json'
import notices from '../data/notices.json'
import collections from '../data/collections.json'
import pending from '../data/pending.json'

const body = $('body'),
  panel = $('panel'),
  local = location.protocol === 'file:'
const href = (url, text) =>
  /^https?:\/\//i.test(url)
    ? '<a class="link" rel="noreferrer" target="_blank" href="' +
      esc(url) +
      '">' +
      esc(text) +
      icon('up') +
      '</a>'
    : ''
const link = (dest, text, cls = 'link') =>
  '<a class="' + cls + '" href="#' + esc(dest) + '">' + text + '</a>'
const title = (t, meta = '') =>
  (meta ? '<div class="overline">' + esc(meta) + '</div>' : '') + '<h2 id="dt">' + esc(t) + '</h2>'
const choice = (value, label, selected) =>
  '<option value="' +
  esc(value) +
  '"' +
  (value === selected ? ' selected' : '') +
  '>' +
  esc(label) +
  '</option>'
const choices = (list, selected = '') => join(list, (x) => choice(x, x, selected))
const byId = (id) => works.find((x) => x.id === id)
const findArea = (id) => regions.find((r) => r.id === id)
const city = (x) => (x.cat === '艺术场景' ? '艺术与想象' : x.area.split(' · ').pop())
const places = [
  ['华东', '上海 南京 济南 莱州 福州 盐城 杭州 慈溪 无锡 山东'],
  ['华北与东北', '北京 天津 哈尔滨 长春 大连'],
  ['西北与西南', '西安 乌鲁木齐 成都 重庆'],
  ['华中与华南', '武汉 广州 深圳 汕头 南宁'],
  ['港澳台', '香港 台北'],
  ['海外', '东京 济州 罗马 伦敦 爱丁堡 巴塞罗那 多伦多 芝加哥 帕萨迪纳 旧金山'],
  ['其他', '艺术与想象'],
]
const allCities = Array.from(new Set(works.map(city))).sort((a, b) => a.localeCompare(b, 'zh-Hans'))
let root = 'earth',
  earthActive = true,
  geoActive = true
const earth = earthMap({ works, link, esc, icon, display, body, join, href })
const atlas = chinaMap({ works: baseWorks, link, esc, icon, display, body, join, byId, city })
let filter = { q: '', cat: '', city: '', use: '' },
  historyPos = 'earth',
  last = 'earth',
  ticket = null,
  memo = '',
  noticeTime,
  server = false
const peerRoom = hosted
  ? reviewRoom({ display, body, title, href, esc, link, baseWorks, toast })
  : null
const desk = hosted ? webDesk({ body, display, link, title, esc, href, earth, byId, save }) : null
if (hosted) {
  const a = document.querySelector('header .new')
  if (a) a.firstChild.textContent = '在线投稿 '
}
if (!hosted && !local && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
  fetch('./api/status')
    .then((r) => (r.ok ? r.json() : null))
    .then((s) => {
      server = s?.inbox === 'relay-v1'
      if (server && $('contribute')) $('contribute').dispatchEvent(new Event('ready'))
    })
    .catch(() => {})
}
function toast(str) {
  const el = $('msg')
  el.textContent = str
  el.classList.add('visible')
  clearTimeout(noticeTime)
  noticeTime = setTimeout(() => el.classList.remove('visible'), 2600)
}
function display(mode, headline, back = '') {
  panel.className = mode
  $('bar').innerHTML =
    (back ? link(back, icon('arrow') + esc(headline)) : '<b>' + esc(headline) + '</b>') +
    localeButton +
    '<a class="close" aria-label="回到地图" href="#' +
    esc(root) +
    '">' +
    icon('cross') +
    '</a>'
  body.innerHTML = ''
  if (!panel.open) panel.showModal()
  body.scrollTop = 0
  $('bar').tabIndex = -1
  $('bar').focus({ preventScroll: true })
}
function row(x, i) {
  return link(
    'work/' + x.id,
    '<i>' +
      num(i) +
      '</i><div><strong ' +
      (x.community ? 'data-verbatim' : '') +
      '>' +
      esc(x.name) +
      '</strong><span class="who"><span ' +
      (x.community && x.author !== '匿名致谢' ? 'data-verbatim' : '') +
      '>' +
      esc(x.author) +
      '</span>' +
      '　·　' +
      esc(x.platform) +
      (x.model ? ' · ' + esc(x.model) : '') +
      '</span></div><small ' +
      (x.community ? 'data-verbatim' : '') +
      '>' +
      esc(x.area) +
      '</small><small class="kind">' +
      esc(
        x.checked === true
          ? '实测体验'
          : x.discovered && x.live
            ? '体验入口'
            : x.live
              ? '可体验'
              : x.kind,
      ) +
      '</small>' +
      icon('arrow'),
    'record',
  )
}
function area(r) {
  display('sheet', '主题岛', 'map')
  const i = regions.indexOf(r),
    list = works.filter((x) => groupFor(x) === r)
  const open = notices.filter((x) => x.area === r.name)
  body.innerHTML =
    '<div class="row glue"><span class="overline">' +
    num(i) +
    '　/　' +
    esc(r.title) +
    '</span>' +
    link('area/' + regions[(i + 1) % 5].id, '下一片区' + icon('arrow')) +
    '</div><h2 id="dt" class="big">' +
    r.name +
    '<sup>' +
    list.length +
    '</sup></h2>' +
    '<p class="question">' +
    esc(r.ask) +
    '</p><div class="flow">' +
    link('write/' + r.id, '我来接一棒 ' + icon('arrow'), 'small-btn') +
    link('start/' + r.id, '另开一题') +
    '<button class="link" id="invite" disabled>存邀请图 ↓</button></div>' +
    (open.length ? '<h3>正在接力</h3>' + join(open, notice) : '') +
    '<h3>作品录</h3><p class="muted">以下是原作者的作品。岛上建筑为本站原创导览模型。</p>' +
    join(list, row) +
    '<div class="flow">' +
    link('index', '全部作品 ' + icon('arrow')) +
    link('china', '中国地图') +
    link('places', '按地域找') +
    '</div>'
  const invite = $('invite')
  setTimeout(() => {
    invite.disabled = false
  }, 690)
  invite.onclick = async () => {
    try {
      await invitation(r, num(i), stage ? world : $('poster'))
    } catch {
      invite.textContent = '未能保存，请重试'
    }
  }
}
function showReferences() {
  const en = english()
  display('', en ? 'References' : '建模参考')
  const lab = references.find((r) => r.assembly === 'delft')
  body.innerHTML =
    title(en ? 'Reference library' : '建模参考') +
    '<p class="muted">' +
    (en
      ? 'Surveys, scans and panoramas for comparison only. Excluded from works and voting.'
      : '实景扫描、全景和测绘数据只供比对，不计入作品，也不参与投票。') +
    '</p>' +
    '<div class="flow">' +
    (lab
      ? '<a class="small-btn" href="/world/delft?lang=' +
        (en ? 'en' : 'zh') +
        '">' +
        (en ? 'Delft · 3D lab' : '代尔夫特 · 模型试拼') +
        '</a>'
      : '') +
    link('discover', en ? 'AI works in review' : 'AI 作品待评') +
    '</div>' +
    [...new Set(references.map((r) => r.kind))]
      .map((kind) => {
        const list = references.filter((r) => r.kind === kind)
        return (
          '<details><summary>' +
          esc(tr(kind)) +
          ' · ' +
          list.length +
          '</summary><ul>' +
          join(list, (r) => '<li data-verbatim>' + href(r.url, en ? r.en : r.name) + '</li>') +
          '</ul></details>'
        )
      })
      .join('')
}
function chapter() {
  display('', hosted ? '作品录' : '第一辑　/　GPT-6.3 Astra')
  body.innerHTML =
    '<div class="row glue">' +
    title('作品录') +
    '<div class="row">' +
    link('china', '中国地图') +
    link('places', '按地域找') +
    link('sources', '更多合集') +
    link('submit', '补录作品 ' + icon('plus')) +
    '</div></div><p class="muted">按作品分组，版本依据来自原帖或工程说明。仅收录链接，未代表作者加入接力。</p>' +
    '<label class="search">' +
    icon('search') +
    '<input type="search" id="q" aria-label="搜作品" placeholder="学校、地点、作者或作品名" value="' +
    esc(filter.q) +
    '"></label>' +
    '<div class="filters">' +
    join(
      ['', ...regions.map((r) => r.id), ...(additions.length ? ['community'] : [])],
      (v) =>
        '<button data-zone="' +
        v +
        '" aria-pressed="' +
        (filter.cat === v) +
        '">' +
        ((v === 'community' ? '共建作品' : findArea(v)?.name) || '全部') +
        '</button>',
    ) +
    '<select id="city" aria-label="地域">' +
    choice('', '全部地域', filter.city) +
    choices(allCities, filter.city) +
    '</select><select id="use" aria-label="可用范围">' +
    choice('', '全部形式', filter.use) +
    choice('live', '有体验入口', filter.use) +
    choice('pending', '发现 · 待评', filter.use) +
    choice('listed', '已收录', filter.use) +
    choice('tested', '实测体验', filter.use) +
    choice('astra', 'GPT-6.3 Astra', filter.use) +
    choice('assets', '含开放资产', filter.use) +
    choice('repo', '项目仓库', filter.use) +
    '</select></div>' +
    '<div class="row glue summary"><div class="muted" id="count" aria-live="polite"></div><button id="wipe" class="link">清空筛选</button></div><div id="items"></div>'
  function search() {
    let q = filter.q.toLowerCase().replace(/[’‘]/g, "'").trim().split(/\s+/)
    const found = works.filter(
      (x) =>
        (!filter.cat ||
          (filter.cat === 'community' ? x.community : groupFor(x)?.id === filter.cat)) &&
        (!filter.city || city(x) === filter.city) &&
        (!filter.use ||
          (filter.use === 'pending'
            ? x.pending
            : filter.use === 'listed'
              ? !x.pending
              : filter.use === 'tested'
                ? x.checked === true
                : filter.use === 'astra'
                  ? astra(x)
                  : filter.use === 'live'
                    ? x.live
                    : filter.use === 'assets'
                      ? x.permission.startsWith('CC')
                      : x.platform === 'GitHub' || x.medium === 'repository')) &&
        q.every((s) =>
          searchable(
            x.name,
            x.area,
            x.author,
            x.why,
            x.kind,
            x.cat,
            x.platform,
            x.originalName || '',
            x.model || (astra(x) ? 'GPT-6.3 Astra' : ''),
            x.placeEn || '',
            x.en || '',
            x.place || '',
          ).includes(s),
        ),
    )
    $('count').textContent = '找到 ' + found.length + ' 组作品'
    $('items').innerHTML =
      join(found, row) ||
      '<h3>这里还没有作品。</h3><div class="flow">' +
        link('submit', '我知道一个原帖 ' + icon('arrow')) +
        '</div>'
  }
  $('q').oninput = (e) => {
    filter.q = e.target.value
    search()
  }
  for (const id of ['city', 'use'])
    $(id).onchange = (e) => {
      filter[id] = e.target.value
      search()
    }
  const buttons = [...body.querySelectorAll('[data-zone]')]
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        filter.cat = b.dataset.zone
        buttons.forEach((v) => v.setAttribute('aria-pressed', v === b ? 'true' : 'false'))
        search()
      }),
  )
  $('wipe').onclick = () => {
    filter = { q: '', city: '', use: '', cat: '' }
    chapter()
  }
  search()
}
function cityList() {
  display('read', '作品录', 'index')
  const visited = new Set()
  function block(label, names) {
    let found = names.filter((n) => allCities.includes(n))
    if (!found.length) return ''
    return (
      '<h3 class="loc">' +
      label +
      '</h3><div class="loclist">' +
      join(found, (c) => {
        visited.add(c)
        return link(
          'city/' + encodeURIComponent(c),
          esc(c) + '<sup>' + works.filter((x) => city(x) === c).length + '</sup>',
          '',
        )
      }) +
      '</div>'
    )
  }
  body.innerHTML =
    title('按地域找') +
    '<p class="muted">按作品所写的地点归类。跨市项目保留省名，创作性场景单列。</p>' +
    join(places, ([t, l]) => block(t, l.split(' '))) +
    block(
      '更多地点',
      allCities.filter((c) => !visited.has(c)),
    ) +
    '<div class="flow">' +
    link('start', '地图上还没有？发起新题 ' + icon('arrow')) +
    '</div>'
}
function view(x) {
  if (x.community) return desk.listing(x)
  const r = groupFor(x)
  const prev =
    ['china', 'earth', 'abroad'].includes(historyPos) ||
    /^(area|spot|province|earth|streets)\//.test(historyPos)
      ? historyPos
      : 'index'
  display(
    'read',
    prev === 'index'
      ? '作品录'
      : prev.startsWith('area/')
        ? r.name + '片区'
        : prev === 'abroad'
          ? '海外作品'
          : earthActive
            ? '地球'
            : '中国地图',
    prev,
  )
  body.innerHTML =
    title(x.name, r.name + '　/　' + x.area) +
    '<p class="source-title" lang="zh-CN" data-verbatim>' +
    esc(x.name) +
    '</p>' +
    '<p class="muted">' +
    esc(x.author) +
    '　·　' +
    esc(x.platform) +
    '</p><p class="desc">' +
    esc(x.why) +
    '</p>' +
    '<div class="flow">' +
    href(x.url, x.platform === 'GitHub' ? '查看仓库' : '打开原帖') +
    href(x.live, '在线体验') +
    (x.id === 'g12' ? link('streets/campus-g12', '在街区图看校园 ' + icon('up')) : '') +
    join(x.links, ([t, u]) => href(u, t)) +
    '</div>' +
    '<hr><h3>可以帮忙看一眼的地方</h3><p class="question">' +
    esc(x.act) +
    '</p><p class="muted">这是本站的提议。想直接帮原作改模，请先联系作者。</p><div class="flow">' +
    link('write/' + x.id, '接这一棒 ' + icon('arrow'), 'small-btn') +
    (hosted ? link('review/' + x.id, '参与校对') : '') +
    link('correct/' + x.id, '纠错或撤下') +
    '</div><hr>' +
    '<p class="muted">' +
    esc(x.evidence) +
    '　·　' +
    esc(x.dateType) +
    ' ' +
    esc(x.date) +
    '</p><h3>' +
    esc(x.permission) +
    '</h3><p>' +
    esc(x.limits) +
    '</p><p class="muted">核对日期 ' +
    esc(x.checked) +
    '　/　' +
    esc(x.id) +
    '</p>'
}
function sources() {
  display('read', '作品录', 'index')
  body.innerHTML =
    title('合集与线索') +
    '<p>点击合集继续找原作者。各站收录范围不同，可能包含其他模型或版本。</p>' +
    join(
      collections,
      ([k, n, u, t]) => '<h3>' + href(u, n) + '</h3><p class="muted">' + esc(t) + '</p>',
    ) +
    '<hr><h2>待核实</h2><p class="muted">这些线索与提名不计入作品录。</p>' +
    join(
      pending,
      ([n, u, t]) =>
        '<h3>' + (u ? href(u, n) : esc(n)) + '</h3><p class="muted">' + esc(t) + '</p>',
    ) +
    '<div class="flow">' +
    link('submit', '补充原帖 ' + icon('arrow')) +
    '</div>'
}
function notice(n) {
  return (
    '<div class="sample"><strong>' +
    esc(n.subject) +
    '</strong><p>' +
    esc(n.summary) +
    '</p>' +
    link('notice/' + n.id, '接这一棒 ' + icon('arrow')) +
    '</div>'
  )
}
function people() {
  display('read', '全民建模计划')
  body.innerHTML =
    title('署名簿') +
    '<div id="peerThanks"></div>' +
    '<p>提供原帖、描述一个转角、补一块模型、帮忙核对，都可以单独署名。同一处地方有不同记忆，也都能留在这里。</p>' +
    (additions.length ? '<h3>共建作品</h3>' + join(additions, (w, i) => row(w, i)) : '') +
    (credits.length
      ? join(
          credits,
          (c) =>
            '<div class="sample"><strong>' +
            esc(c.by) +
            '　·　' +
            esc(c.role) +
            '</strong><p>' +
            esc(c.summary) +
            '</p><p class="muted">' +
            esc(c.subject) +
            '　' +
            esc(c.id) +
            '</p></div>',
        )
      : '') +
    '<h3>作品作者</h3><p>每条作品的作者都标在标题下方，原作许可和链接在详情里。</p><div class="flow">' +
    link('index', '查找原作者 ' + icon('arrow')) +
    '</div><hr>' +
    '<p class="muted">署名意愿和素材许可分开记录。更改署名或撤下记录时，请附上当初的编号。</p><div class="flow">' +
    link('correct', '更正署名') +
    link('start', '发起接力 ' + icon('arrow')) +
    '</div>'
  showCredits($('peerThanks'), esc, link)
}
function about() {
  display('read', '全民建模计划')
  body.innerHTML =
    title('怎么接下一棒？') +
    '<p class="desc">你可以画一条路，也可以只写一句话。</p><p>比如，有人搭了一座钟楼。你刚好在那儿读过书，记得钟面朝操场，放学时看不到。把年份和站的位置写下来，下一位就知道该往哪儿查。</p>' +
    '<h3>找一处，也能另起一题</h3><p>在地球上点一个位置，按省市找作品，或从主题岛挑一件作品。也可以从你想做的东西开始，写清最希望别人帮忙的那一步。没有地域限制，虚构的世界也可以。</p><div class="flow">' +
    link('start', '发起接力 ' + icon('arrow'), 'small-btn') +
    link('submit', '补录原作') +
    (hosted ? link('review', '同行评审') : '') +
    link('collect', hosted ? '投稿方式' : '投稿方式与 Skill') +
    '</div>' +
    (notices.length ? '<h3>正在接力</h3>' + join(notices, notice) : '') +
    '<h3>先独立写，再互相看</h3><p>真实场景注明年代和依据。不同年代分别留档，存疑之处保留异议。第一期试行 72 小时讨论、至少 3 张独立有效票，其中至少 2 人熟悉题材或当地，三分之二赞成才建议合入。作者和直接利益相关者回避。票数不能替代授权。</p>' +
    '<h3>每一笔都有回执</h3><p>可选匿名、昵称或先不公开。即使建议暂时没采用，也可以署名。整理人确认公开范围后，才会把摘要列入署名簿。照片、代码和模型另外确认可用范围。</p>' +
    '<div class="flow">' +
    link('open', '开源共建') +
    link('people', '去署名簿') +
    link('sources', '资料来源') +
    '</div><hr>' +
    '<p class="muted">第一辑收录 ' +
    baseWorks.length +
    (hosted
      ? ' 组原帖或项目说明提到 6.3 Astra 的作品。在线地图显示地形和地点，不绘制行政界线。优先展示 GPT-6.3 Astra，其他 AI 主导建模的作品也可参加。'
      : ' 组原帖或项目说明提到 6.3 Astra 的作品，整理于 2026 年 12 月 16 日。参与接力可以用任何工具。地球可按城市或经纬度定位，进入街区时会联网。中国地图按地区索引，主题岛是按题材创作的微缩模型，建筑位置没有地理含义，模型也不来自被索引的作者。标题采用马善政毛笔楷书，中国地图使用 SVG，主题岛用 Three.js 绘制。') +
    '</p>'
}
function proposal(kind, id) {
  if (hosted) return desk.propose(kind, id)
  const x = byId(id),
    n = notices.find((t) => t.id === id),
    r = x ? groupFor(x) : findArea(id)
  const back = x ? 'work/' + x.id : r ? 'area/' + r.id : root
  const role =
    kind === 'start'
      ? '发起新题'
      : kind === 'submit'
        ? '补录作品'
        : kind === 'correct'
          ? '校对细节'
          : r?.id === 'dream'
            ? '做模型'
            : '补充记忆'
  const subject =
    x?.name ||
    n?.subject ||
    (kind === 'write' && r ? r.title : earth.prefill(id) || atlas.prefill(id))
  const label = {
    start: '发起接力',
    write: '接这一棒',
    submit: '补录作品',
    correct: '纠错与撤下',
    notice: '接这一棒',
  }[kind]
  const text =
    kind === 'correct'
      ? '请写下作品或贡献编号、希望更正的地方或撤下请求。'
      : x
        ? x.act
        : kind === 'start'
          ? '已经做到了哪儿？下一位可以帮什么忙？'
          : kind === 'submit'
            ? '请注明作者、所用 AI 模型和创作依据。实拍全景和扫描只作参考。'
            : n?.summary || r?.ask || '你想做什么？'
  display(
    'entry',
    x
      ? '作品详情'
      : r
        ? r.name + '片区'
        : root === 'map'
          ? '主题岛'
          : earthActive
            ? '地球'
            : '中国地图',
    back,
  )
  body.innerHTML =
    title(label) +
    '<p>' +
    esc(text) +
    '</p><form id="contribute">' +
    '<label>题目或地点<input name="subject" required maxlength="52" placeholder="' +
    esc(r?.idea || '作品名、地点或一个新想法') +
    '" value="' +
    esc(tr(subject)) +
    '"></label>' +
    '<div class="pair"><label>片区<select name="area">' +
    choices(zones, r?.name || n?.area || '其他') +
    '</select></label><label>我想做的事<select name="role">' +
    choices(actions, role) +
    '</select></label></div>' +
    '<label>具体写一笔<textarea name="note" required maxlength="400" placeholder="一句话也可以。请只写适合分享的细节，不留私人信息。"></textarea></label>' +
    '<div class="pair"><label>年代或版本 <small>选填</small><input name="era" maxlength="20" placeholder="记不清可以留空"></label><label>公开出处 <small>' +
    (kind === 'submit' ? '' : '选填') +
    '</small><input type="url" name="source" maxlength="380" ' +
    (kind === 'submit' ? 'required' : '') +
    ' placeholder="https://" value="' +
    esc(x?.url || '') +
    '"></label></div>' +
    '<div class="pair"><label>署名意愿<select name="credit">' +
    choices(creditChoices) +
    '</select></label><label hidden id="nickBox">公开昵称<input autocomplete="off" name="nick" maxlength="24"></label></div>' +
    traceHTML +
    '<p class="muted" id="privacy">' +
    (server ? '发送到本机收件箱，不会同步 GitHub。' : '先在本地预览。') +
    ' 公开前另行核对摘要，素材授权单独确认。</p><p class="error" id="problem" role="alert"></p>' +
    '<div class="flow"><button class="accent" type="submit">' +
    (server ? '提交接力' : '生成接力单') +
    icon('arrow') +
    '</button>' +
    link('collect', hosted ? '投稿方式' : '投稿方式与 Skill') +
    '</div></form>'
  const form = $('contribute'),
    nickname = form.elements.nick,
    who = form.elements.credit
  who.onchange = () => {
    let ok = who.value === creditChoices[2]
    $('nickBox').hidden = !ok
    nickname.required = ok
    if (!ok) nickname.value = ''
  }
  const attached = attachTrace(form)
  let online = server
  form.addEventListener('ready', () => {
    online = true
    form.querySelector('button[type=submit]').innerHTML = '提交接力' + icon('arrow')
    $('privacy').textContent =
      '发送到本机收件箱，不会同步 GitHub。公开前另行核对摘要，素材授权单独确认。'
  })
  form.onsubmit = async (e) => {
    e.preventDefault()
    const btn = form.querySelector('button[type=submit]')
    try {
      const data = validate({
        ...Object.fromEntries(new FormData(form)),
        ...attached(),
        work: x?.id || r?.id || n?.id || '',
      })
      btn.disabled = true
      let id = makeId()
      if (online) {
        const res = await fetch('./api/relay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        const d = await res.json()
        if (!res.ok) throw Error(d.error || '没有送达，内容仍保存在本页。')
        id = d.id
      }
      ticket = { id, ...data }
      memo = online ? '已送达' : '接力单已生成'
      location.hash = 'receipt'
    } catch (e) {
      btn.disabled = false
      $('problem').textContent = e.message
    }
  }
}
function save(name, type, t) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([t], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function receipt() {
  if (!ticket) {
    location.replace('#map')
    return
  }
  display('read', '接力回执')
  const x = ticket,
    lines = [
      x.id + '　' + x.subject,
      tr(x.area) + ' · ' + tr(x.role) + (x.era ? ' · ' + x.era : ''),
      x.note,
      x.source,
      x.trace ? (english() ? englishTrace(x.trace) : describeTrace(x.trace)) : '',
      tr('署名意愿') + '　' + tr(x.credit) + (x.nick ? ' · ' + x.nick : ''),
    ]
      .filter(Boolean)
      .join('\n')
  body.innerHTML =
    title(memo, ticket.id) +
    '<p>' +
    (memo === '已送达' ? '本机收件箱已记录，尚未发送到 GitHub。请保留编号。' : '本页没有上传。') +
    '</p>' +
    '<textarea class="copybox" rows="7" aria-label="接力单正文" readonly>' +
    esc(lines) +
    '</textarea>' +
    '<div class="flow"><button id="download" class="small-btn">保存接力单 ↓</button><button class="link" id="clip">复制文字</button></div><p class="muted" id="clipResult" role="status">署名与素材复用需另行确认。</p>' +
    '<hr>' +
    link(root, '回到地图 ' + icon('arrow')) +
    '　' +
    link('collect', '投稿方式')
  $('download').onclick = () =>
    save(x.id + '.json', 'application/json', JSON.stringify(localized(ticket, english()), null, 2))
  $('clip').onclick = async () => {
    try {
      await navigator.clipboard.writeText(body.querySelector('textarea').value)
      $('clipResult').textContent = '已复制。'
    } catch {
      body.querySelector('textarea').select()
      $('clipResult').textContent = '已选中全文，请用系统复制命令。'
    }
  }
}
function route() {
  let [name, id] = location.hash.slice(1).split('/')
  if (!name) name = 'earth'
  if (hosted) {
    if (name === 'spot') {
      location.replace('#earth/' + id)
      return
    }
    if (name === 'province') {
      location.replace('#locations')
      return
    }
    if (name === 'geoinfo') {
      location.replace('#earthinfo')
      return
    }
  }
  const prev = last
  last = location.hash.slice(1) || 'earth'
  const areaView = name === 'area' && findArea(id)
  document.body.classList.toggle('inspecting', !!areaView)
  if (['map', 'area'].includes(name)) root = 'map'
  if (['china', 'province', 'spot'].includes(name)) root = last
  if (['earth', 'streets'].includes(name)) root = last
  earthActive = (hosted && root === 'china') || /^(earth|streets)(\/|$)/.test(root)
  geoActive = root !== 'map'
  $('planet').hidden = !earthActive
  document.body.classList.toggle('global-view', earthActive)
  if (!earthActive) earth.leave()
  document.body.classList.toggle('geographic', geoActive)
  $('china').hidden = !geoActive || earthActive
  for (const key of ['reset', 'smaller', 'larger'])
    $(key).hidden = !geoActive && stageStarted && !stage
  for (const a of document.querySelectorAll('nav a')) {
    if (
      a.hash ===
      (hosted && root === 'china'
        ? '#china'
        : earthActive
          ? '#earth'
          : geoActive
            ? '#china'
            : '#map')
    )
      a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  if (earthActive) {
    stage?.pause(true)
    if (['earth', 'streets'].includes(name) || (hosted && name === 'china')) {
      panel.close()
      body.textContent = ''
      ticket = null
      if (!earth.show(name, id)) location.replace('#earth')
      return
    }
    if (!earth.initialized()) earth.show()
  } else if (geoActive) {
    stage?.pause(true)
    if (name === 'china' || name === 'province' || name === 'spot') {
      panel.close()
      body.textContent = ''
      ticket = null
      if (!atlas.show(name, id)) {
        location.replace('#china')
        return
      }
      return
    }
    if (!atlas.initialized()) atlas.show('china')
  } else {
    initIsland()
  }
  if (areaView) {
    stage?.pause(false)
    stage?.focus(areaView)
    area(areaView)
    return
  }
  if (prev.startsWith('area/')) stage?.reset()
  stage?.pause(name !== 'map')
  if (name === 'map') {
    stage?.reset()
    panel.close()
    body.textContent = ''
    ticket = null
    return
  }
  if (hosted && name === 'desk') myDesk({ display, body, link, title, esc, toast })
  else if (hosted && name === 'review') peerRoom(id)
  else if (name === 'destinations') earth.directory()
  else if (name === 'abroad') earth.abroad()
  else if (name === 'earthinfo') earth.info()
  else if (name === 'locations') atlas.directory()
  else if (name === 'geoinfo') atlas.info()
  else if (name === 'models') showReferences()
  else if (['discover', 'play'].includes(name)) {
    filter = {
      q: '',
      cat: '',
      city: '',
      use: { discover: 'pending', play: 'live' }[name],
    }
    chapter()
  } else if (name === 'index') chapter()
  else if (name === 'city') {
    try {
      id = decodeURIComponent(id)
    } catch {
      id = ''
    }
    filter = { city: allCities.includes(id) ? id : '', cat: '', q: '', use: '' }
    location.replace('#index')
  } else if (name === 'work' && byId(id)) {
    if (
      /^(area|spot|province|earth|streets)\//.test(prev) ||
      ['index', 'earth', 'abroad'].includes(prev)
    )
      historyPos = prev
    else if (prev === 'china') historyPos = 'china'
    view(byId(id))
  } else if (['write', 'start', 'correct', 'submit', 'notice'].includes(name)) proposal(name, id)
  else if (name === 'receipt') receipt()
  else if (name === 'places') cityList()
  else if (name === 'sources') sources()
  else if (name === 'people') people()
  else if (name === 'open') openCommunity({ body, display, title })
  else if (name === 'about') about()
  else if (hosted && name === 'track') desk.track()
  else if (hosted && name === 'collect') desk.guide()
  else if (name === 'collect')
    intake({
      display,
      body,
      link,
      href,
      icon,
      load: (x) => {
        ticket = x
        memo = '已打开接力单'
        location.hash = 'receipt'
      },
    })
  else if (name === 'menu') {
    display('read', '接力集')
    body.innerHTML =
      '<h2 id="dt">去哪里？</h2><div class="panel-menu">' +
      join(
        [
          ['earth', '地球'],
          ['destinations', '地点目录'],
          ['abroad', '海外作品'],
          ['china', '中国地图'],
          ['map', '主题岛'],
          ['locations', '分省目录'],
          ['index', '作品录'],
          ['places', '按地域找'],
          ['people', '署名簿'],
          ['open', '开源共建'],
          ['collect', '投稿方式'],
          ...(hosted
            ? [
                ['review', '同行评审'],
                ['desk', '我的评审'],
                ['track', '查询或撤回'],
              ]
            : []),
          ['about', '共建手册'],
          ['start', '发起接力'],
        ],
        ([v, t]) => link(v, t + icon('arrow'), ''),
      ) +
      '</div>'
  } else location.replace('#map')
  body.scrollTop = 0
}
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  location.hash = root
})
panel.addEventListener('click', (e) => {
  if (e.target !== panel) return
  const b = panel.getBoundingClientRect()
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    location.hash = root
})
window.addEventListener('hashchange', route)
$('random').onclick = () => {
  historyPos = 'index'
  location.hash = 'work/' + works[Math.floor(Math.random() * works.length)].id
}
document.addEventListener('keydown', (e) => {
  if (panel.open || e.metaKey || e.ctrlKey || e.altKey) return
  if (earthActive) {
    earth.keyboard(e)
    return
  }
  if (geoActive) {
    atlas.keyboard(e)
    return
  }
  if (e.key === 'ArrowLeft') stage?.turn(0.36)
  if (e.key === 'ArrowRight') stage?.turn(-0.36)
  if (e.key === '+' || e.key === '=') stage?.zoom(1.2)
  if (e.key === '-') stage?.zoom(1 / 1.2)
  if (e.key === '0' || e.key === 'Escape') stage?.reset()
})
if (narrow.matches && stage) $('helper').textContent = '拖动旋转　双指缩放'
for (let i = 0; i < pins.length; i++) {
  const pin = pins[i],
    r = regions[i],
    items = works.filter((x) => groupFor(x) === r)
  const hint = $('helper'),
    original = hint.textContent
  const reveal = () => {
    if (!narrow.matches)
      hint.textContent = r.name + '　/　' + items.length + ' 组作品　·　' + r.title
  }
  const hide = () => {
    hint.textContent = original
  }
  pin.addEventListener('pointerenter', reveal)
  pin.addEventListener('pointerleave', hide)
  pin.addEventListener('focus', reveal)
  pin.addEventListener('blur', hide)
}
initLocale()
if (hosted) reminders()
window.addEventListener('relay-language', () => {
  $('sendGuest')?.dispatchEvent(new Event('update-language'))
  if (panel.open && last === 'receipt' && ticket) receipt()
})
route()

// Quiet algorithmic wind chimes, never autoplay.
let audio,
  breeze,
  timer,
  counter = 0
$('sound').onclick = async () => {
  try {
    if (!audio) {
      audio = new AudioContext()
      breeze = audio.createGain()
      breeze.gain.value = 0.14
      breeze.connect(audio.destination)
    }
    const active = $('sound').getAttribute('aria-pressed') !== 'true'
    if (active) {
      await audio.resume()
      const note = () => {
        const freq = [329.63, 493.88, 659.25, 440, 392, 293.66, 493.88, 587.33][counter++ % 8]
        const t = audio.currentTime
        for (let [factor, level] of [
          [1, 0.55],
          [2, 0.087],
          [3.005, 0.039],
        ]) {
          const oscillator = audio.createOscillator(),
            gain = audio.createGain()
          oscillator.frequency.value = freq * factor
          gain.gain.setValueAtTime(0.0001, t)
          gain.gain.linearRampToValueAtTime(level, t + 0.036)
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 4.9 / factor)
          oscillator.connect(gain)
          gain.connect(breeze)
          oscillator.start(t)
          oscillator.stop(t + 5)
        }
      }
      note()
      timer = setInterval(note, 2260)
    } else {
      clearInterval(timer)
      await audio.suspend()
    }
    $('sound').setAttribute('aria-pressed', String(active))
    $('sound').setAttribute('aria-label', active ? '关闭声音' : '开启声音')
  } catch {
    toast('当前浏览器不支持声音')
  }
}

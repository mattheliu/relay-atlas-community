import { english, en } from './locale.js'
import { sphere } from './sphere.js'
import { streetLayer } from './streets.js'
import { worldIndex, clamp, wrap, project, unproject, coordinate, rad } from './world-index.js'
const $ = (id) => document.getElementById(id)
const home = [30, 71, 1]
const quick = [
  ['东亚', 32, 116, 2.25],
  ['欧洲', 49, 7, 2.8],
  ['北美', 40, -96, 1.72],
  ['南半球', -29, 88, 1],
]
const priority =
  '北京 东京 伦敦 罗马 上海 广州 成都 乌鲁木齐 哈尔滨 旧金山 多伦多 芝加哥 帕萨迪纳 爱丁堡 巴塞罗那 西安 济州'.split(
    ' ',
  )
const shift = {
  北京: [-29, -43],
  上海: [65, 12],
  东京: [51, -22],
  广州: [-21, 48],
  伦敦: [-55, -33],
  成都: [-60, 2],
  乌鲁木齐: [-19, -39],
  罗马: [40, 26],
  多伦多: [51, -26],
  帕萨迪纳: [20, 42],
  爱丁堡: [-10, -45],
  巴塞罗那: [-46, 23],
  哈尔滨: [26, -42],
}
const placeName = (c) => (c.free ? '选点' : c.name)
const position = (c) =>
  Math.abs(c.lat).toFixed(3) +
  '° ' +
  (c.lat < 0 ? 'S' : 'N') +
  '　' +
  Math.abs(c.lon).toFixed(3) +
  '° ' +
  (c.lon < 0 ? 'W' : 'E')
const intl = new Intl.DisplayNames(['zh-Hans'], { type: 'region' })
const country = (c) => c.area || (c.code ? intl.of(c.code) + ' · ' + c.name : '地图选点')
const prefix = (c) =>
  c.reference
    ? english()
      ? 'Reference point'
      : '地理参考点'
    : c.community
      ? '共建作品'
      : c.regional
        ? '跨市作品'
        : c.free
          ? '经纬度'
          : c.area?.includes(' · ')
            ? c.area.split(' · ')[0]
            : c.area
              ? '中国'
              : intl.of(c.code)
export function earthMap({ works, link, esc, icon, display, body, join, href }) {
  const index = worldIndex($('towns').textContent, works)
  const streets = streetLayer({ link, icon })
  const quiet = matchMedia('(prefers-reduced-motion:reduce)')
  const view = $('globeview'),
    panel = $('planetpanel'),
    layer = $('orbit'),
    over = $('globe-overlap'),
    limb = $('limb')
  let width = 0,
    height = 0,
    base = 0,
    radius = 0,
    lat = home[0],
    lon = home[1],
    scale = 1,
    frame = 0,
    paint,
    focus = null,
    started = false,
    lastId = '',
    inStreet = false,
    spots = [],
    pending = false
  function ticks() {
    let str =
      '<circle r="515" fill="none" stroke="#b7af90" stroke-width=".8"/><circle r="510" fill="none" stroke="#c4b397" stroke-width="1"/>'
    for (let i = 0; i < 360; i += 1)
      str +=
        '<path transform="rotate(' +
        i +
        ')" d="M0 -515v-' +
        (i % 30 === 0 ? 16 : i % 5 === 0 ? 10 : 4) +
        '" stroke="' +
        (i % 30 ? '#b6af91' : '#845039') +
        '" stroke-width="' +
        (i % 5 ? 1 : 1.7) +
        '"/>'
    str += '<path fill="#ad3b23" d="M0-540l5 10h-10Z"/>'
    limb.innerHTML = str
  }
  function resize() {
    if (!view.clientWidth || !view.clientHeight) return
    width = view.clientWidth
    height = view.clientHeight
    base = Math.min(width, height) * 0.453
    view.style.setProperty('--diameter', base * 2 + 'px')
    draw()
  }
  function populate() {
    layer.innerHTML = ''
    const list = index.spots.filter((p) => !focus?.anchor || p.id !== focus.cityId)
    if (focus && !list.includes(focus)) list.unshift(focus)
    function score(c) {
      const i = priority.indexOf(c.name)
      return c === focus ? -2 : i < 0 ? 100 - c.items.length : i
    }
    list.sort((a, b) => score(a) - score(b))
    spots = list.map((c) => {
      const a = document.createElement('a')
      a.href = '#earth/' + c.id
      a.dataset.pin = c.id
      if (c.community) a.dataset.verbatim = ''
      a.className = 'earthpoint' + (c === focus ? ' chosen' : '')
      const words = placeName(c)
      a.setAttribute('aria-label', words + ' ' + (c.items.length ? c.items.length + ' 组' : '查看'))
      a.innerHTML =
        '<i></i><span></span><b>' +
        esc(words) +
        (c.items.length ? '<em>' + c.items.length + '</em>' : '') +
        '</b>'
      a.onclick = (ev) => {
        if (ev.detail === 0 || ev.target.closest('b')) return
        const near = spots.filter(
          (o) => !o.a.hidden && Math.hypot(o.x - m.x, o.y - m.y) < (width < 550 ? 22 : 14),
        )
        if (near.length < 2) return
        ev.preventDefault()
        over.hidden = false
        over.innerHTML =
          '<button aria-label="关闭选项">' +
          icon('cross') +
          '</button><small>附近的地点</small>' +
          join(near, (o) =>
            link('earth/' + o.c.id, esc(o.c.name) + '<em>' + o.c.items.length + '</em>', ''),
          )
        over.querySelector('button').onclick = () => (over.hidden = true)
        over.style.left = clamp(m.x - 70, 4, width - 184) + 'px'
        over.style.top = clamp(m.y + 10, 4, height - over.offsetHeight - 6) + 'px'
      }
      layer.append(a)
      const m = { c, a, tag: a.children[2], stem: a.children[1] }
      return m
    })
  }
  function draw() {
    if (!width || view.hidden || !$('planet').isConnected || $('planet').hidden) return
    radius = base * scale
    over.hidden = true
    paint?.(width, height, radius, lat, lon, scale)
    view.classList.toggle('closer', scale > 1.09)
    const taken = [],
      compact = width < 560
    const dots = []
    for (const m of spots) {
      const [x, y, z] = project(m.c, lat, lon)
      m.x = x * radius + width / 2
      m.y = y * radius + height / 2
      m.a.hidden = z < 0.05 || m.x < 5 || m.y < 5 || m.x > width - 5 || m.y > height - 5
      if (!m.a.hidden) dots.push(m)
    }
    for (const m of dots) {
      const { x, y, a, stem, tag, c } = m
      a.style.transform = 'translate(' + x + 'px,' + y + 'px)'
      const long = c.name.length > 3
      const w =
          (english()
            ? Math.min(63, en(placeName(c)).length * 3.75 + (c.items.length ? 21 : 10))
            : Math.min(c.name.length, 7) * 7 + (c.items.length ? 23 : 14)) * (compact ? 0.86 : 1),
        h = compact ? 11 : 14
      let t = null
      if (c === focus || taken.length < (compact ? 5 : 9) || scale > 2.4) {
        const pref = Object.hasOwn(shift, c.name) ? shift[c.name] : [48, -30]
        const lead = compact ? 0.78 : 1
        for (const [u, v] of [
          pref,
          [50, -28],
          [-52, 28],
          [46, 36],
          [-46, -36],
          [0, -48],
          [0, 48],
          [68, 0],
          [-68, 0],
          [40, 58],
          [-40, -58],
        ]) {
          const dx = (u + (long ? Math.sign(u) * 8 : 0)) * lead,
            dy = v * lead,
            n = x + dx,
            k = y + dy
          if (n - w < 1 || n + w > width || k - h < 2 || k + h > height) continue
          if (taken.some((b) => Math.abs(n - b.x) < w + b.w + 6 && Math.abs(k - b.y) < h + b.h + 5))
            continue
          if (dots.some((d) => Math.abs(n - d.x) < w + 4 && Math.abs(k - d.y) < h + 5)) continue
          t = { x: n, y: k, w, h, dx, dy }
          break
        }
      }
      a.style.zIndex = c === focus ? 20 : t ? 6 : 1
      tag.hidden = stem.hidden = !t
      if (t) {
        taken.push(t)
        tag.style.transform = 'translate(' + t.dx + 'px,' + t.dy + 'px) translate(-50%,-50%)'
        stem.style.width = Math.hypot(t.dx, t.dy) + 'px'
        stem.style.transform = 'rotate(' + Math.atan2(t.dy, t.dx) + 'rad)'
      }
    }
  }
  function schedule() {
    if (!pending) {
      pending = true
      requestAnimationFrame(() => {
        pending = false
        draw()
      })
    }
  }
  function stop() {
    cancelAnimationFrame(frame)
  }
  function fly(a, b, k, duration = 620) {
    stop()
    const l = lat,
      g = lon,
      s = scale,
      start = performance.now(),
      dx = wrap(b - g)
    const step = (t) => {
      const f = quiet.matches ? 1 : clamp((t - start) / duration, 0, 1),
        q = f * f * (3 - 2 * f)
      lat = l + (a - l) * q
      lon = wrap(g + dx * q)
      scale = s + (k - s) * q
      draw()
      if (f < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }
  function zoom(f) {
    if (inStreet) return streets.zoom(f)
    fly(lat, lon, clamp(scale * f, 1, 15), 230)
  }
  function reset() {
    if (inStreet) return streets.reset()
    if (lastId === 'china') fly(34, 105, 2.7, 650)
    else if (focus) location.hash = 'earth'
    else fly(...home)
  }
  const fingers = new Map()
  let moved = false,
    start = null,
    span = 0
  const dist = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  function local(ev) {
    const box = view.getBoundingClientRect()
    return [ev.clientX - box.x - width / 2, ev.clientY - box.y - height / 2]
  }
  view.onpointerdown = (ev) => {
    if (ev.button !== 0 || ev.target.closest('a,button,#globe-overlap')) return
    stop()
    over.hidden = true
    view.setPointerCapture(ev.pointerId)
    fingers.set(ev.pointerId, [ev.clientX, ev.clientY])
    if (fingers.size === 1) {
      moved = false
      start = [ev.clientX, ev.clientY]
    } else {
      moved = true
      span = dist()
    }
  }
  view.onpointermove = (ev) => {
    const old = fingers.get(ev.pointerId)
    if (!old) return
    fingers.set(ev.pointerId, [ev.clientX, ev.clientY])
    if (fingers.size > 1) {
      const d = dist()
      if (span > 0) scale = clamp((scale * d) / span, 1, 15)
      span = d
    } else {
      if (Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 4) moved = true
      if (!moved) return
      lon = wrap(lon - (ev.clientX - old[0]) / radius / rad / Math.max(0.25, Math.cos(lat * rad)))
      lat = clamp(lat + (ev.clientY - old[1]) / radius / rad, -90, 90)
    }
    schedule()
  }
  view.onpointerup = (ev) => {
    if (!fingers.delete(ev.pointerId) || moved || fingers.size) return
    const [x, y] = local(ev),
      hit = unproject(x / radius, y / radius, lat, lon)
    if (hit) location.hash = 'earth/' + coordinate(...hit)
  }
  view.onpointercancel = view.onlostpointercapture = (ev) => fingers.delete(ev.pointerId)
  view.addEventListener(
    'wheel',
    (ev) => {
      if (ev.target.closest('#globe-overlap')) return
      stop()
      ev.preventDefault()
      const [x, y] = local(ev),
        hit = unproject(x / radius, y / radius, lat, lon)
      const next = clamp(
        scale * Math.exp(-clamp(ev.deltaY * (ev.deltaMode ? 18 : 1), -180, 180) * 0.0035),
        1,
        15,
      )
      if (hit && next > scale) {
        const q = 1 - scale / next
        lat = clamp(lat + (hit[0] - lat) * q, -90, 90)
        lon = wrap(lon + wrap(hit[1] - lon) * q)
      }
      scale = next
      schedule()
    },
    { passive: false },
  )
  function list(items) {
    return join(items, (w) => {
      const label =
        w.medium === 'viewer'
          ? english()
            ? 'View model'
            : '看模型'
          : w.medium === 'service'
            ? english()
              ? 'Explore'
              : '看场景'
            : english()
              ? 'Open'
              : '体验'
      const direct =
        w.live && /^https:\/\//.test(w.live)
          ? '<a class="earth-launch" target="_blank" rel="noopener noreferrer" href="' +
            esc(w.live) +
            '" aria-label="' +
            esc(label + ' · ' + w.name) +
            '">' +
            label +
            '</a>'
          : ''
      return (
        '<div class="earth-entry">' +
        link(
          'work/' + w.id,
          '<strong ' +
            (w.community ? 'data-verbatim' : '') +
            '>' +
            esc(w.name) +
            '</strong><small><span ' +
            (w.community && w.author !== '匿名致谢' ? 'data-verbatim' : '') +
            '>' +
            esc(w.author) +
            '</span>' +
            '　·　' +
            (w.pending ? '<span class="discover-tag">发现 · 待评</span>　' : '') +
            (w.model ? esc(w.model) + ' · ' : '') +
            (w.assembly
              ? '模型试拼'
              : w.checked === true
                ? '实测体验'
                : w.discovered
                  ? w.live
                    ? '体验入口'
                    : w.kind
                  : w.live
                    ? '在线体验'
                    : w.platform === 'GitHub'
                      ? '查看仓库'
                      : '看原帖') +
            '</small>' +
            icon('up'),
          'earth-work',
        ) +
        direct +
        '</div>'
      )
    })
  }
  function finder() {
    return (
      '<div class="worldfind"><label>' +
      icon('search') +
      '<input id="worldq" placeholder="搜城市、学校或经纬度" type="search" autocomplete="off" aria-label="搜索全球城市、学校或纬度和经度"><button aria-label="搜索">' +
      icon('arrow') +
      '</button></label><div id="worldmatches" hidden></div></div>'
    )
  }
  function enableFinder() {
    const input = $('worldq'),
      matches = $('worldmatches')
    function update() {
      const q = input.value.trim()
      matches.hidden = !q
      if (!q) return
      const res = index.find(q)
      matches.innerHTML =
        join(res, (m) =>
          m.w
            ? link(
                'work/' + m.w.id,
                '<span ' +
                  (m.w.community ? 'data-verbatim' : '') +
                  '>' +
                  esc(m.w.name) +
                  '</span><small>作品</small>',
                'match',
              )
            : link(
                (inStreet ? 'streets/' : 'earth/') + m.id,
                esc(m.free ? m.id : m.name) +
                  '<small>' +
                  esc(m.free ? '坐标' : m.items.length ? m.items.length + ' 组' : prefix(m)) +
                  '</small>',
                'match',
              ),
        ) || '<p>未收录此名称。试试英文名，或输入纬度、经度，如 48.86, 2.35。</p>'
    }
    input.oninput = update
    input.onfocus = update
    matches.onclick = (e) => {
      const a = e.target.closest('a')
      if (a && a.hash === location.hash && focus) {
        matches.hidden = true
        input.value = ''
        if (inStreet) streets.reset()
        else fly(focus.lat, focus.lon, 2.1)
      }
    }
    function go() {
      if (!input.value) {
        input.focus()
        return
      }
      update()
      matches.querySelector('a')?.click()
    }
    input.parentElement.querySelector('button').onclick = go
    input.onkeydown = (e) => {
      if (e.isComposing) return
      if (e.key === 'Enter') go()
      if (e.key === 'Escape') {
        matches.hidden = true
        input.blur()
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        matches.querySelector('a')?.focus()
      }
    }
  }
  document.addEventListener('pointerdown', (e) => {
    if (!over.contains(e.target)) over.hidden = true
    if (!e.target.closest('.worldfind') && $('worldmatches')) $('worldmatches').hidden = true
  })
  function cover(china = false) {
    panel.innerHTML =
      '<div class="geo-over">全民建模计划 <span></span> 世界篇</div>' +
      '<div class="titling"><h1>接力集</h1><em class="seal">共<br>建</em></div>' +
      '<p class="earth-text">你最熟悉的地方，长什么样？</p>' +
      finder() +
      '<div class="shortcut">' +
      join(quick, ([name], i) => '<button data-fly="' + i + '">' + name + '</button>') +
      '</div>' +
      '<div class="world-routes">' +
      link('index', '浏览作品 <i>' + works.length + '</i> ' + icon('arrow'), 'geo-start') +
      ($('community')
        ? link('review', '同行评审 ' + icon('up'), 'other-work')
        : link('abroad', '海外作品 ' + icon('up'), 'other-work')) +
      '</div>'
    if (!china && works.some((w) => w.pending)) {
      panel.insertAdjacentHTML(
        'beforeend',
        '<div class="discovery-nav">' +
          link('discover', '发现 · 待评 <b>' + works.filter((w) => w.pending).length + '</b>', '') +
          link('play', '体验入口', '') +
          link('models', '建模参考', '') +
          '</div>',
      )
    }
    if (china) {
      panel.querySelector('.geo-over').textContent = '全民建模计划'
      panel.querySelector('.titling h1').textContent = '中国'
      panel.querySelector('.earth-text').textContent = '找一座城，看看谁在这里创作。'
      panel.querySelector('.shortcut').innerHTML = ['北京', '上海', '成都', '宝鸡']
        .map((v, i) => link('earth/' + ['1816670', '1796236', '1815286', '10942359'][i], v, ''))
        .join('')
      panel.querySelector('.world-routes').innerHTML =
        link('locations', '分省目录', 'geo-start') + link('earth', '全球', 'other-work')
    }
    for (const el of panel.querySelectorAll('[data-fly]'))
      el.onclick = () => fly(...quick[+el.dataset.fly].slice(1), 790)
    enableFinder()
  }
  function showPlace(c) {
    const spot = c.community ? '<span data-verbatim>' + esc(c.name) + '</span>' : esc(c.name),
      label = c.anchor
        ? esc(c.area)
        : c.regional || c.free
          ? esc(prefix(c))
          : esc(c.code ? intl.of(c.code) : prefix(c))
    const anchor = [...index.anchors.values()].find((a) => a.cityId === c.id)
    const others = spots
      .filter((m) => m.c.id !== c.id)
      .map((m) => [m.c, project(m.c, c.lat, c.lon)[2]])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
    panel.innerHTML =
      '<div class="worldback">' +
      link('earth', icon('arrow') + ' 全球', '') +
      '<span>' +
      label +
      '</span></div><h2>' +
      spot +
      '</h2><div class="earth-coord">' +
      position(c) +
      '</div>' +
      '<div class="worldaction">' +
      (inStreet
        ? link('earth/' + c.id, '返回地球', 'geo-start')
        : link('streets/' + c.id, '进入街区 ' + icon('arrow'), 'geo-start')) +
      link('start/@' + c.id, '在此发起 ' + icon('up'), 'other-work') +
      '</div>' +
      '<p class="worldnote">' +
      (inStreet
        ? '移动地图，把十字对准你想共建的位置。建筑高度可能为估算。'
        : c.reference
          ? english()
            ? 'Reference point only. See each record for its source.'
            : '参考点仅用于定位，依据见作品详情。'
          : c.community
            ? '地点由投稿人选择，坐标可能为区域示意。'
            : c.anchor
              ? '位置取自作者公开的模型原点，街道底图独立加载。'
              : c.regional
                ? '跨市作品仅归到省。图钉为区域示意点。'
                : c.free
                  ? '自由选点。进入街区需联网，可查看道路和建筑。'
                  : '城市参考点。进入街区需联网，可查看道路和建筑。') +
      '</p>' +
      (c.items.length
        ? '<div class="earth-list">' + list(c.items) + '</div>'
        : '<p class="empty-here">这里还没有收录作品。</p><div class="nearest">' +
          join(others, ([m, d]) =>
            link(
              'earth/' + m.id,
              esc(m.name) + ' <i>' + Math.round(Math.acos(clamp(d, -1, 1)) * 6371) + ' km</i>',
              '',
            ),
          ) +
          '</div>') +
      (anchor ? link('streets/' + anchor.id, '在街区图看校园 ' + icon('up'), 'local-map') : '') +
      (c.anchor
        ? '<div class="flow">' +
          link('earth/' + c.cityId, '返回帕萨迪纳') +
          href(c.source, '位置来源') +
          '</div>'
        : '') +
      (!c.community &&
      c.area &&
      c.items.length &&
      !c.regional &&
      !c.anchor &&
      !index.overseas.some((w) => c.items.includes(w))
        ? $('community')
          ? link('locations', '分省目录', 'local-map')
          : link('spot/' + c.id, '在中国地图查看 ' + icon('arrow'), 'local-map')
        : '') +
      finder()
    panel.scrollTop = 0
    enableFinder()
  }
  function initEarth() {
    if (started) return
    started = true
    ticks()
    new ResizeObserver(resize).observe(view)
    window.addEventListener('relay-language', resize)
    sphere($('sphere'))
      .then((fn) => {
        paint = fn
        if (!fn) $('globe-error').hidden = false
        resize()
        view.classList.toggle('ready', !!paint)
      })
      .catch(() => {
        $('globe-error').hidden = false
      })
  }
  function show(mode = 'earth', id = '') {
    const flat = mode === 'streets' && id === 'world'
    const c = flat
      ? { flat: true, id: 'world', name: '平面地图', lat: 18, lon: 8, items: [] }
      : id
        ? index.get(id)
        : null
    if ((id && !c) || (mode === 'streets' && !c)) return false
    const sceneKey = mode === 'china' ? 'china' : id
    const changed = sceneKey !== lastId || inStreet !== (mode === 'streets')
    initEarth()
    lastId = sceneKey
    focus = c
    inStreet = mode === 'streets'
    $('planet').classList.toggle('pin-mode', !!c)
    $('planet').classList.toggle('street-mode', inStreet)
    view.hidden = inStreet
    $('planet').classList.toggle('flat-mode', flat)
    if (!inStreet && streets.active()) streets.close()
    populate()
    if (c) {
      if (flat) {
        panel.innerHTML =
          '<div class="worldback">' +
          link('earth', icon('arrow') + ' 地球', '') +
          '<span>在线地图</span></div><h2>平面地图</h2>' +
          finder() +
          '<p class="worldnote">拖动地图，滚轮或双指放大。城市密集时，数字表示附近的地点数。点开红点看作品。</p>' +
          '<p class="worldnote">选一处公共场所，把地图中心的十字移过去，就能带着坐标发起接力。</p>' +
          '<div class="nearest">' +
          link('streets/6167865', '多伦多', '') +
          link('streets/campus-g12', '加州理工', '') +
          link('streets/1850147', '东京', '') +
          '</div>'
        panel.scrollTop = 0
        enableFinder()
      } else showPlace(c)
      if (inStreet) {
        stop()
        streets.open(c, index.spots)
      } else {
        resize()
        if (changed || scale < 1.35 || Math.abs(c.lat - lat) > 5 || Math.abs(wrap(c.lon - lon)) > 5)
          fly(c.lat, c.lon, Math.max(2.1, Math.min(9, scale)), 600)
      }
    } else {
      cover(mode === 'china')
      resize()
      if (mode === 'china') fly(34, 105, 2.7, 750)
      else if (changed) fly(...home)
    }
    return true
  }
  function keyboard(e) {
    if (e.target.matches('input,select,textarea')) return
    if (e.key === 'Escape') {
      if (!over.hidden) over.hidden = true
      else if (inStreet) location.hash = focus?.flat ? 'earth' : 'earth/' + focus.id
      else reset()
      return
    }
    if (e.key === '0') reset()
    if (inStreet && e.target.closest('#streetmap')) return
    if (e.key === '+' || e.key === '=') zoom(1.55)
    if (e.key === '-') zoom(0.68)
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowDown: [-1, 0], ArrowUp: [1, 0] }[e.key]
    if (!d || inStreet) return
    e.preventDefault()
    fly(clamp(lat + (d[0] * 22) / scale, -90, 90), lon + (d[1] * 24) / scale, scale, 180)
  }
  function directory() {
    display('read', '全球', 'earth')
    const content = join(['中国', '亚洲其他城市', '欧洲', '北美'], (t, i) => {
      const cities = index.spots.filter(
        (c) =>
          !c.community &&
          (!index.overseas.some((w) => c.items.includes(w))
            ? !i
            : i === 1
              ? ['JP', 'KR'].includes(c.code)
              : i === 2
                ? ['IT', 'GB', 'ES'].includes(c.code)
                : i === 3),
      )
      return (
        '<h3 class="loc">' +
        t +
        '</h3><div class="loclist">' +
        join(cities, (c) =>
          link('earth/' + c.id, esc(c.name) + '<sup>' + c.items.length + '</sup>', ''),
        ) +
        '</div>'
      )
    })
    body.innerHTML =
      '<h2 id="dt">地点目录</h2><p>每一处都可以打开地图，也可以搜索别的地点，发起第一棒。</p>' +
      (index.spots.some((c) => c.community)
        ? '<h3 class="loc">共建作品</h3><div class="loclist">' +
          join(
            index.spots.filter((c) => c.community),
            (c) => link('earth/' + c.id, esc(c.name), ''),
          ) +
          '</div>'
        : '') +
      content +
      '<div class="flow">' +
      link('abroad', '海外作品') +
      link('area/dream', '艺术与想象') +
      link('locations', '中国分省浏览') +
      '</div>'
  }
  function abroad() {
    display('read', '地球', 'earth')
    body.innerHTML =
      '<h2 id="dt">海外作品</h2><p>按作品中的地点归类。' +
      index.overseas.length +
      ' 组里有 ' +
      index.grouped.length +
      ' 组高校作品。原作归各自作者，收录不代表已加入共建。</p>' +
      join(
        [
          ['高校', index.grouped],
          ['街区与历史', index.overseas.filter((w) => !index.grouped.includes(w))],
        ],
        ([name, items]) =>
          '<h3 class="loc">' +
          name +
          '　' +
          items.length +
          '</h3>' +
          join(items, (w) => {
            const c = index.byWork.get(w.id)
            return (
              '<section class="foreign">' +
              list([w]) +
              '<div>' +
              link('earth/' + c.id, esc(c.area) + ' ' + icon('arrow'), '') +
              href(w.live || w.url, w.live ? '在线体验' : '看原帖') +
              '</div></section>'
            )
          }),
      )
  }
  function info() {
    display('read', '全球', 'earth')
    body.innerHTML =
      '<h2 id="dt">从地球到街道</h2><p>拖动地球，滚轮或双指缩放。点城市名查作品，点空白处选坐标。方向键旋转，0 复位。搜索框接受纬度、经度，例如 48.86, 2.35。</p><h3>作品和地点</h3><p>' +
      index.byWork.size +
      ' 组作品有地理归属，其中一组跨市，落在区域示意点。其余 ' +
      (works.length - index.byWork.size) +
      ' 组艺术想象另列。城市点不能当作建筑或校区地址。地球不绘制政区边界。</p><h3>离线底图</h3><p>地名选自 GeoNames cities15000，筛选并增加中文别名，CC BY 4.0。收录 ' +
      (
        index.points.size - index.spots.filter((c) => c.regional || c.community).length
      ).toLocaleString('zh-CN') +
      ' 个城镇参考点，部分地名仅支持原文或英文。陆地与湖泊来自 Natural Earth。地形来自 Mapzen Terrain Tiles，GMTED2010 / USGS、ETOPO1 / NOAA。光影与颜色均为艺术处理。</p><h3>联网街区</h3><p>点击平面地图或进入街区后，浏览器向 OpenFreeMap 请求对应区域的地图。道路、标签和建筑覆盖因地而异。立体建筑来自地图数据，并非作者的模型。极区与离线状态可在地球上选点。作品原帖和外部体验也需联网。</p><div class="flow">' +
      join(
        [
          ['GeoNames', 'https://download.geonames.org/export/dump/'],
          ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
          ['Natural Earth', 'https://www.naturalearthdata.com/about/terms-of-use/'],
          ['Mapzen', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md'],
          ['MapLibre', 'https://maplibre.org/'],
          ['OpenFreeMap', 'https://openfreemap.org/'],
          ['© OpenMapTiles', 'https://openmaptiles.org/'],
          ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
        ],
        ([t, u]) => href(u, t),
      ) +
      '</div>'
  }
  return {
    show,
    directory,
    abroad,
    info,
    keyboard,
    zoom,
    reset,
    point: (id) => index.get(id),
    find: (q) => index.find(q),
    forWork: (id) => index.byWork.get(id),
    initialized: () => started,
    leave: () => {
      stop()
      if (streets.active()) streets.close()
    },
    prefill: (id) => {
      if (!id?.startsWith('@')) return ''
      const c = index.get(id.slice(1))
      return (c ? (c.free ? c.id : c.anchor ? c.name : country(c)) : '').slice(0, 52)
    },
  }
}

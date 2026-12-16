// Chinese is the stable data vocabulary. Localize display strings, never stored form values.
import copy from '../data/locales/en.json' with { type: 'json' }
import catalog from '../data/locales/works.en.json' with { type: 'json' }
import works from '../data/works.json' with { type: 'json' }
const words = new Map(Object.entries(copy))
for (const w of works)
  for (const key of ['name', 'why', 'act']) {
    const en = catalog[w.id]?.[key]
    if (en) words.set(w[key], en)
  }
const authored = new Set(works.map((w) => w.author))
const zhRegion = new Intl.DisplayNames('zh-Hans', { type: 'region' })
const enRegion = new Intl.DisplayNames('en', { type: 'region' })
for (const c of new Set(
  (globalThis.document?.getElementById('towns')?.textContent || '')
    .split('\n')
    .map((l) => l.split('\t')[1]),
)) {
  if (!/^[A-Z]{2}$/.test(c)) continue
  const word = zhRegion.of(c)
  if (!words.has(word)) words.set(word, enRegion.of(c))
}
function initial() {
  const requested = new URLSearchParams(globalThis.location?.search).get('lang')
  if (['en', 'zh'].includes(requested)) return requested
  try {
    return localStorage.getItem('relay-atlas.locale') === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}
let current = initial()
export const english = () => current === 'en'
const cjk = /[\u3400-\u9fff]/
const keys = [...words.keys()]
  .filter((s) => s.length > 1 && !s.includes('<'))
  .sort((a, b) => b.length - a.length)
const pattern = new RegExp(keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
export function en(raw) {
  if (typeof raw !== 'string' || !cjk.test(raw)) return raw
  const value = raw.trim()
  if (value === '切换语言 / Switch language') return 'Switch language / 中文'
  if (words.has(value)) return raw.replace(value, () => words.get(value))
  if (authored.has(value)) return raw
  // Phrases with counts or a creator handle are assembled at runtime.
  const m = value.match(/^找到 (\d+) 组作品$/)
  if (m) return m[1] + ' ' + (m[1] === '1' ? 'work' : 'works')
  if (/^按作品中的地点归类。/.test(value) && value.match(/\d+/g)?.length >= 2) {
    const [all, campus] = value.match(/\d+/g)
    return (
      all +
      ' works outside China, including ' +
      campus +
      ' campus projects. Listing does not imply participation. The original creators retain their work.'
    )
  }
  const parts = value.split(/([　\s]*·[　\s]*)/)
  if (parts.length > 1 && parts.some((x) => authored.has(x)))
    return parts.map((x) => (authored.has(x) ? x : en(x))).join('')
  let text = raw
    .replace(pattern, (x) => words.get(x))
    .replace(/(\d+)\s*组(?:作品)?/g, (_, n) => n + (n === '1' ? ' work' : ' works'))
    .replace(/(\d+)\s*次/g, '×$1')
    .replace(/(\d+)\s*works\b/g, (_, n) => n + (n === '1' ? ' work' : ' works'))
    .replace(/　/g, ' ')
  return text
}
export const tr = (s) => (english() ? en(s) : s)
export function searchable(...values) {
  return [...values, ...values.map(en)].join(' ').replace(/[’‘]/g, "'").toLowerCase()
}
const memory = new WeakMap()
const attrs = ['placeholder', 'title', 'aria-label', 'alt']
function localize(node) {
  if (node.nodeType === 3) {
    const p = node.parentElement
    if (
      !p ||
      ['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT'].includes(p.tagName) ||
      p.closest('[data-verbatim],.maplibregl-map,.seal')
    )
      return
    let backup = memory.get(node)
    if (backup && node.data !== backup.en && node.data !== backup.zh) backup = null
    if (!backup && english() && cjk.test(node.data)) {
      backup = { zh: node.data, en: en(node.data) }
      memory.set(node, backup)
    }
    if (backup && node.data !== backup[current]) node.data = backup[current]
    return
  }
  if (
    node.nodeType !== 1 ||
    node.matches('style,script,textarea[data-verbatim],noscript,.maplibregl-map')
  )
    return
  if (node.matches('[data-language]')) {
    const label = english() ? '中文' : 'EN'
    if (node.textContent !== label) node.textContent = label
    node.setAttribute('lang', english() ? 'zh-CN' : 'en')
    return
  }
  const known = memory.get(node) || {}
  for (const key of attrs) {
    const v = node.getAttribute(key)
    if (!v) continue
    if (english() && cjk.test(v) && known[key]?.en !== v) known[key] = { zh: v, en: en(v) }
    if (known[key] && [known[key].zh, known[key].en].includes(v) && v !== known[key][current])
      node.setAttribute(key, known[key][current])
  }
  if (Object.keys(known).length) memory.set(node, known)
  for (const child of node.childNodes) localize(child)
}
export const localeButton =
  '<button type="button" data-language aria-label="切换语言 / Switch language">EN</button>'
export function initLocale() {
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') for (const n of r.addedNodes) localize(n)
      else localize(r.target)
    }
  })
  function refresh() {
    document.documentElement.lang = english() ? 'en' : 'zh-CN'
    localize(document.body)
    document.title = tr('接力集 · 全民建模计划')
    document.querySelector('meta[name=description]').content = tr(
      '在地球上找一座城，走进街区，逛世界各地的三维作品、找原作者，或发起一次创作接力。',
    )
  }
  refresh()
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: attrs,
  })
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-language]')) return
    current = english() ? 'zh' : 'en'
    try {
      localStorage.setItem('relay-atlas.locale', current)
    } catch {}
    try {
      const u = new URL(location.href)
      u.searchParams.set('lang', current)
      history.replaceState(null, '', u)
    } catch {}
    refresh()
    window.dispatchEvent(new Event('relay-language'))
  })
}

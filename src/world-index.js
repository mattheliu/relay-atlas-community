import { searchable } from './locale.js'
import cities from '../data/cities.json' with { type: 'json' }
import edition from '../data/world.json' with { type: 'json' }
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const wrap = (n) => ((((n + 180) % 360) + 360) % 360) - 180
export const rad = Math.PI / 180
export const coordinate = (lat, lon) => lat.toFixed(4) + ',' + wrap(lon).toFixed(4)
export function parseCoord(s) {
  const m = s.trim().match(/^([+-]?\d{1,3}(?:\.\d+)?)\s*[,，\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/)
  if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) return null
  return {
    id: coordinate(+m[1], +m[2]),
    name: '地图选点',
    lat: +m[1],
    lon: +m[2],
    free: true,
    items: [],
  }
}
export function project(c, lat, lon) {
  const phi = c.lat * rad,
    dl = (c.lon - lon) * rad,
    p = lat * rad,
    a = Math.cos(phi) * Math.cos(dl)
  return [
    Math.cos(phi) * Math.sin(dl),
    a * Math.sin(p) - Math.sin(phi) * Math.cos(p),
    a * Math.cos(p) + Math.sin(phi) * Math.sin(p),
  ]
}
export function unproject(x, y, lat, lon) {
  const r = 1 - x * x - y * y
  if (r < 0) return null
  const z = Math.sqrt(r),
    p = lat * rad
  return [
    Math.asin(clamp(z * Math.sin(p) - y * Math.cos(p), -1, 1)) / rad,
    wrap(lon + Math.atan2(x, z * Math.cos(p) + y * Math.sin(p)) / rad),
  ]
}
const norm = (x) =>
  x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
export function worldIndex(data, works) {
  const groups = new Map()
  for (const w of works) {
    if (w.community || w.cat === '艺术场景') continue
    if (!groups.has(w.area)) groups.set(w.area, [])
    groups.get(w.area).push(w)
  }
  const points = new Map(),
    known = new Map(Object.entries(edition.cities))
  for (const c of cities)
    known.set(c.geonameId, c.city === c.province ? c.city : c.province + ' · ' + c.city)
  for (const row of data.trim().split('\n')) {
    const [id, code, la, lo, all] = row.split('\t')
    const labels = all.split('|'),
      area = known.get(id)
    const name = area?.split(' · ').pop() || edition.aliases[id] || labels[0]
    points.set(id, {
      id,
      code,
      lat: +la,
      lon: +lo,
      name,
      area,
      english: labels[0],
      keys: norm(name + '|' + all).split('|'),
      items: groups.get(area) || [],
    })
  }
  for (const [area, [lat, lon]] of Object.entries(edition.regional)) {
    const id = 'reg-' + Object.keys(edition.regional).indexOf(area)
    points.set(id, {
      id,
      lat,
      lon,
      name: area,
      area,
      keys: [area],
      regional: true,
      items: groups.get(area) || [],
    })
  }
  for (const w of works.filter((w) => w.community)) {
    if (!points.has(w.pointId))
      points.set(w.pointId, {
        id: w.pointId,
        name: w.place,
        lat: w.lat,
        lon: w.lon,
        community: true,
        reference: !!w.locationBasis,
        keys: [norm(w.place), norm(w.placeEn || w.place)],
        items: [],
      })
    const p = points.get(w.pointId)
    if (w.discovered) p.keys.push(norm(w.place), norm(w.placeEn))
    p.items.push(w)
  }
  const spots = [...points.values()].filter((c) => c.items.length)
  const byWork = new Map(spots.flatMap((c) => c.items.map((w) => [w.id, c])))
  const overseas = spots.filter((c) => edition.cities[c.id]).flatMap((c) => c.items)
  const anchors = new Map(
    Object.entries(edition.anchors).map(([work, d]) => [
      'campus-' + work,
      {
        ...d,
        id: 'campus-' + work,
        area: points.get(d.cityId).area,
        anchor: true,
        items: works.filter((w) => w.id === work),
      },
    ]),
  )
  const grouped = overseas.filter((w) => w.cat === '高校')
  function find(s) {
    const q = norm(s)
    if (!q) return []
    const pos = parseCoord(q)
    if (pos) return [pos]
    const exact = [],
      starts = [],
      partial = []
    for (const c of points.values()) {
      if (c.keys.includes(q)) exact.push(c)
      else if (starts.length < 10 && c.keys.some((k) => k.startsWith(q))) starts.push(c)
      else if (partial.length < 6 && q.length > 1 && c.keys.some((k) => k.includes(q)))
        partial.push(c)
    }
    exact.sort((a, b) => Number(!!b.items.length) - Number(!!a.items.length))
    const records = works
      .filter((w) =>
        norm(
          searchable(
            w.name,
            w.author,
            w.area,
            w.en || '',
            w.originalName || '',
            w.placeEn || '',
            w.place || '',
          ),
        ).includes(q.replace(/[’‘]/g, "'")),
      )
      .map((w) => ({ w, c: byWork.get(w.id) }))
    return [
      ...exact.slice(0, 3),
      ...records.slice(0, 4),
      ...starts,
      ...exact.slice(3),
      ...partial,
    ].slice(0, 12)
  }
  return {
    points,
    spots,
    anchors,
    byWork,
    overseas,
    grouped,
    find,
    get: (id) => points.get(id) || anchors.get(id) || parseCoord(String(id)),
  }
}

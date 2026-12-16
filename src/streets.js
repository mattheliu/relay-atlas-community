import { english } from './locale.js'
import { coordinate, wrap } from './world-index.js'
const $ = (id) => document.getElementById(id)
export function streetLayer({ link, icon }) {
  let live = null,
    place = null,
    controller = null,
    timer,
    serial = 0
  const host = $('streets'),
    surface = $('streetmap'),
    status = $('mapstate'),
    target = $('crossplace')
  // Filter operands in the live style can be absent on individual features.
  function guardMissing(expr) {
    if (!Array.isArray(expr)) return expr
    const [op, value] = expr
    if (['<=', '>=', '<', '>'].includes(op) && value?.[0] === 'get') {
      const fallback = op.startsWith('<') ? 1e6 : -1
      return [op, ['to-number', ['coalesce', value, fallback], fallback], expr[2]]
    }
    return expr.map(guardMissing)
  }
  window.addEventListener('relay-language', () => {
    if (!live?.isStyleLoaded()) return
    for (const layer of live.getStyle().layers) {
      if (
        layer.type === 'symbol' &&
        layer.layout?.['text-field'] &&
        /label|highway-name|poi|airport/.test(layer.id)
      ) {
        live.setLayoutProperty(layer.id, 'text-field', [
          'coalesce',
          ['get', english() ? 'name:en' : 'name:zh'],
          ['get', 'name'],
          ['get', 'name:en'],
          '',
        ])
      }
    }
  })
  function close() {
    ++serial
    clearTimeout(timer)
    host.hidden = true
    controller?.abort()
    live?.remove()
    live = null
    place = null
    surface.replaceChildren()
  }
  function message(msg) {
    status.textContent = msg
    status.hidden = !msg
  }
  function sync() {
    if (!live) return
    const { lng, lat } = live.getCenter()
    target.textContent = coordinate(lat, lng).replace(',', ', ')
    $('markhere').href = '#earth/' + coordinate(lat, lng)
    $('makehere').href = '#start/@' + coordinate(lat, lng)
    $('openstreet').href =
      'https://www.openstreetmap.org/#map=' +
      Math.round(live.getZoom()) +
      '/' +
      lat.toFixed(5) +
      '/' +
      wrap(lng).toFixed(5)
    $('tilt').textContent = live.getPitch() > 15 ? '俯视' : '倾斜'
  }
  function initial(c) {
    if (c.flat)
      return {
        center: [c.lon, c.lat],
        zoom: Math.max(0, Math.log2(Math.max(surface.clientWidth, surface.clientHeight) / 512)),
        bearing: 0,
        pitch: 0,
      }
    return { center: [c.lon, c.lat], zoom: c.anchor ? 15.9 : 14.7, pitch: 46, bearing: -16 }
  }
  function reset() {
    if (live) live.easeTo({ ...initial(place), duration: 420 })
  }
  async function open(c, spots) {
    if (place?.id === c.id) return
    close()
    host.hidden = false
    place = c
    const ticket = serial
    $('streetback').href = c.flat ? '#earth' : '#earth/' + c.id
    $('streetback').innerHTML = icon('arrow') + ' 地球'
    target.textContent = coordinate(c.lat, c.lon).replace(',', ', ')
    $('markhere').href = '#earth/' + coordinate(c.lat, c.lon)
    $('makehere').href = '#start/@' + coordinate(c.lat, c.lon)
    $('openstreet').href = 'https://www.openstreetmap.org/#map=15/' + c.lat + '/' + c.lon
    controller = new AbortController()
    if (Math.abs(c.lat) > 85.05) {
      message('极区超出街道底图范围，请返回地球查看。')
      return
    }
    if (!navigator.onLine) {
      message('当前离线。返回地球仍可搜索和选点。')
      return
    }
    message('正在载入街道和建筑…')
    timer = setTimeout(() => {
      if (ticket === serial) message('街道数据加载较慢，可回地球或打开原地图。')
    }, 14000)
    try {
      const r = await fetch('https://tiles.openfreemap.org/styles/liberty', {
        signal: controller.signal,
      })
      if (!r.ok) throw Error()
      const style = await r.json()
      if (serial !== ticket) return
      const library = window.maplibregl
      if (!library?.Map) throw Error()
      // This view focuses on cities and landscape, independently of administrative boundaries.
      style.layers = style.layers.filter(
        (l) => l['source-layer'] !== 'boundary' && !/^label_(country|state)/.test(l.id),
      )
      const solid = style.layers.find((l) => l.id === 'building-3d')
      if (solid) {
        solid.paint['fill-extrusion-color'] = [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 0],
          0,
          '#efe6d5',
          35,
          '#deceb8',
          140,
          '#b7c2b8',
        ]
        solid.paint['fill-extrusion-height'] = ['coalesce', ['get', 'render_height'], 0]
        solid.paint['fill-extrusion-base'] = ['coalesce', ['get', 'render_min_height'], 0]
        solid.paint['fill-extrusion-opacity'] = 0.95
      }
      for (const layer of style.layers) {
        if (layer.filter) layer.filter = guardMissing(layer.filter)
        if (layer['source-layer'] === 'poi' && layer.layout) delete layer.layout['icon-image']
        if (layer.id === 'water' && layer.type === 'fill') layer.paint['fill-color'] = '#94c8c8'
        if (
          layer.type === 'symbol' &&
          layer.layout?.['text-field'] &&
          /label|highway-name|poi|airport/.test(layer.id)
        )
          layer.layout['text-field'] = [
            'coalesce',
            ['get', english() ? 'name:en' : 'name:zh'],
            ['get', 'name'],
            ['get', 'name:en'],
            '',
          ]
      }
      if (c.flat) {
        style.sources.relay = {
          type: 'geojson',
          cluster: true,
          clusterRadius: 24,
          clusterMaxZoom: 10,
          data: {
            type: 'FeatureCollection',
            features: spots.map((v) => ({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [v.lon, v.lat] },
              properties: { key: v.id, name: v.name },
            })),
          },
        }
        style.layers.push(
          {
            id: 'relay-spots',
            type: 'circle',
            source: 'relay',
            paint: {
              'circle-color': '#bd4027',
              'circle-radius': ['case', ['has', 'point_count'], 13, 6],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#fff6db',
            },
          },
          {
            id: 'relay-counts',
            source: 'relay',
            type: 'symbol',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['to-string', ['get', 'point_count']],
              'text-allow-overlap': true,
              'text-font': ['Noto Sans Regular'],
              'text-size': 12,
            },
            paint: { 'text-color': '#ffffff' },
          },
        )
      }
      const m = (live = new library.Map({
        container: surface,
        style,
        canvasContextAttributes: { antialias: true },
        ...initial(c),
        attributionControl: false,
        renderWorldCopies: true,
        localIdeographFontFamily: 'PingFang SC, Microsoft YaHei, sans-serif',
      }))
      m.on('styleimagemissing', ({ id }) => {
        // A neutral fallback for optional road shields missing from the provider's sprite.
        if (!id || m.hasImage(id)) return
        const data = new Uint8Array(24 * 16 * 4)
        for (let i = 0; i < data.length; i += 4) data.set([248, 245, 227, 238], i)
        m.addImage(id, { width: 24, height: 16, data })
      })
      m.on('move', sync)
      m.on('click', (ev) => {
        const feature =
          c.flat &&
          m.getLayer('relay-spots') &&
          m.queryRenderedFeatures(ev.point, { layers: ['relay-spots'] })[0]
        if (feature?.properties?.key) {
          location.hash = 'earth/' + feature.properties.key
          return
        }
        if (feature?.properties?.cluster) {
          m.easeTo({ center: ev.lngLat, zoom: m.getZoom() + 2, duration: 430 })
          return
        }
        m.easeTo({ center: ev.lngLat, duration: 250 })
      })
      m.on('load', () => {
        if (serial !== ticket) return
        sync()
        message('')
      })
      m.on('idle', () => {
        if (serial !== ticket) return
        clearTimeout(timer)
        if (m.areTilesLoaded() && m.queryRenderedFeatures().length > 0) message('')
        else message('这里缺少可见要素，试着缩小范围或移动地图。')
      })
      m.on('error', () => {
        if (serial === ticket) message('部分街道数据未载入，请检查网络或返回地球。')
      })
      $('tilt').onclick = () =>
        m.easeTo({
          pitch: m.getPitch() > 15 ? 0 : 54,
          bearing: m.getPitch() > 15 ? 0 : -18,
          duration: 420,
        })
      sync()
    } catch {
      if (serial === ticket) {
        clearTimeout(timer)
        message('街道需要联网和 WebGL，可打开原地图或返回地球。')
      }
    }
  }
  return {
    open,
    close,
    reset,
    zoom: (f) => live?.zoomTo(live.getZoom() + Math.log2(f) * 1.7, { duration: 200 }),
    active: () => !!place,
  }
}

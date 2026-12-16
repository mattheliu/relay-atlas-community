import * as T from 'three'
import { sculpt } from './world.js'

export function createStage(el, regions, notify) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 120)
  const root = new T.Group()
  scene.add(root)
  const renderer = new T.WebGLRenderer({
    canvas: el,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  })
  renderer.setClearColor(0, 0)
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const sun = new T.DirectionalLight(0xffe6c0, 2.37)
  sun.position.set(-7, 12, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 42 })
  sun.shadow.bias = -0.00024
  sun.shadow.normalBias = 0.016
  sun.shadow.radius = 2
  scene.add(sun, new T.HemisphereLight(0xfffcf7, 0xfce3cb, 1.5))
  const rear = new T.DirectionalLight(0xa4d1e6, 0.69)
  rear.position.set(6, 4, -8)
  scene.add(rear)
  const tick = sculpt(root)
  let w = 0,
    h = 0,
    base = 0,
    angle = 0,
    targetAngle = 0,
    scale = 1,
    toScale = 1,
    px = 0,
    py = 0,
    panX = 0,
    panY = 0,
    time = 0,
    last = 0,
    freeze = false,
    focused = null
  let lastShadow = -10,
    lastServed = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
  const point = new T.Vector3()
  const N = (x, y, z) => point.set(x, y, z).project(camera)
  function resize() {
    w = el.clientWidth
    h = el.clientHeight
    renderer.setPixelRatio(Math.min(2, Math.max(devicePixelRatio, 1.45), Math.sqrt(4000000 / w / h)))
    renderer.setSize(w, h, false)
    base = Math.min(w / 20.8, h / 14.2)
    if (focused) focus(focused)
    draw()
  }
  function draw() {
    const s = base * scale
    camera.position.set(Math.sin(angle) * 34, 23.3, Math.cos(angle) * 34)
    camera.lookAt(0, 0, 0)
    Object.assign(camera, {
      left: (-w / 2 - px) / s,
      right: (w / 2 - px) / s,
      top: (h / 2 + py) / s + 0.53,
      bottom: (-h / 2 + py) / s + 0.53,
    })
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    tick(time)
    if (time - lastShadow > 0.19) {
      renderer.shadowMap.needsUpdate = true
      lastShadow = time
    }
    renderer.render(scene, camera)
    if (notify)
      notify(
        regions.map(({ at }) => {
          let t = N(...at)
          return [((1 + t.x) * w) / 2, ((1 - t.y) * h) / 2]
        }),
        scale,
        angle,
      )
  }
  function focus(r) {
    focused = r
    if (!r) {
      toScale = 1
      targetAngle = 0
      panX = 0
      panY = 0
      return
    }
    targetAngle = 0
    toScale = 1.68
    const [x, y, z] = r.at
    panX = -x * toScale * base
    panY = (y * 0.825 - z * 0.565 - 0.53 - 1) * toScale * base
  }
  function zoom(k, x = w / 2, y = h / 2) {
    focused = null
    let n = clamp(toScale * k, 0.72, 2.92),
      r = n / toScale
    panX = clamp((1 - r) * (x - w / 2) + panX * r, -0.54 * w * n, 0.54 * w * n)
    panY = clamp((1 - r) * (y - h / 2) + panY * r, -0.51 * h * n, 0.51 * h * n)
    toScale = n
  }
  function frame(t) {
    requestAnimationFrame(frame)
    if (freeze || t - last < 15 || document.hidden) return
    const delta = Math.min(0.085, (t - last) / 1000)
    const a = reduced.matches ? 1 : 1 - Math.exp(-delta * 10.7)
    let d =
      Math.abs(targetAngle - angle) +
      Math.abs(toScale - scale) +
      Math.abs(panX - px) +
      Math.abs(panY - py)
    if ((reduced.matches || t - lastServed < 53) && d < 0.0001) return
    lastServed = t
    last = t
    if (!reduced.matches) time += delta
    angle += (targetAngle - angle) * a
    scale += (toScale - scale) * a
    px += (panX - px) * a
    py += (panY - py) * a
    draw()
  }
  let pointers = new Map(),
    dist = 0,
    start
  el.onpointerdown = (e) => {
    if (e.button > 0 && e.button !== 2) return
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    start = [e.clientX, e.clientY]
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      dist = Math.hypot(a[0] - b[0], a[1] - b[1])
    }
  }
  el.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    const [ox, oy] = pointers.get(e.pointerId),
      dx = e.clientX - ox,
      dy = e.clientY - oy
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    focused = null
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        n = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (dist && n) zoom(n / dist)
      dist = n
    } else if (e.shiftKey || e.buttons === 2 || toScale > 1.22) {
      panX = clamp(panX + dx, -w * 0.55 * toScale, w * 0.55 * toScale)
      panY = clamp(panY + dy, -h * 0.55 * toScale, h * 0.55 * toScale)
    } else {
      targetAngle -= dx * 0.0067
    }
  }
  el.onpointercancel = el.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  el.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (!pointers.size && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) {
      const b = el.getBoundingClientRect(),
        x = e.clientX - b.left,
        y = e.clientY - b.top
      const pairs = regions
        .map((r) => {
          const v = N(...r.at)
          return [Math.hypot(((1 + v.x) * w) / 2 - x, ((1 - v.y) * h) / 2 - y), r.id]
        })
        .sort((a, b) => a[0] - b[0])
      if (pairs[0][0] < 2.67 * base * scale)
        el.dispatchEvent(new CustomEvent('spot', { detail: pairs[0][1] }))
    }
  }
  el.oncontextmenu = (e) => e.preventDefault()
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const b = el.getBoundingClientRect()
      zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.002), e.clientX - b.left, e.clientY - b.top)
    },
    { passive: false },
  )
  resize()
  new ResizeObserver(resize).observe(el)
  requestAnimationFrame(frame)
  return {
    zoom,
    focus,
    turn: (k) => {
      targetAngle += k
      focused = null
    },
    pause: (f) => {
      freeze = f
    },
    reset: () => focus(null),
  }
}

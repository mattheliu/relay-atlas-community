import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
const $ = (id) => document.getElementById(id)
const { manifest: m, glb } = JSON.parse($('model').textContent)
const map = {},
  scenes = {},
  lods = Object.keys(glb)
async function open() {
  if (new URL(location.href).searchParams.get('lang') === 'en') {
    document.documentElement.lang = 'en'
    document.title = 'Delft · Building layers'
    const phrases = {
      '接力集　/　模型试拼': 'RELAY ATLAS / 3D LAB',
      '代尔夫特 · 五栋建筑': 'Five buildings',
      赤陶色为替换对象: 'Selected in orange',
      建成年: 'Built',
      点云年份: 'Survey',
      '地面为示意，网格边长 10 米': 'Reference grid · 10 m',
      全场三角面: 'Scene triangles',
      '拖动环视 · 滚轮缩放 · 右键平移': 'Drag to orbit · Scroll to zoom · Right-drag to pan',
      单栋近看: 'Close-up',
      西南两栋: 'Southwest',
      东北三栋: 'Northeast',
      全部定位: 'Overview',
      仅替换一栋: 'Replace one',
      '还原至 1.2': 'Reset to 1.2',
      返回地图: 'Back to map',
      '已选区、重设原点、三角化、分层着色并转换为 GLB。':
        'Selection, recentering, triangulation, display colors and GLB export. ',
      数据服务: 'Source',
      '显示失败，请用支持 WebGL 2 的浏览器打开。': 'WebGL 2 is required.',
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const t = walker.currentNode
      if (t.parentElement.tagName === 'SCRIPT') continue
      for (const [from, to] of Object.entries(phrases)) t.nodeValue = t.nodeValue.replace(from, to)
    }
  }
  const english = document.documentElement.lang === 'en'
  const info = m.registration
  document.querySelector('h1').textContent = info.heading
  document.title = english ? info.en : info.name
  $('back').href =
    '/?lang=' +
    (english ? 'en' : 'zh') +
    '#earth/pin-' +
    info.lat.toFixed(4) +
    ',' +
    info.lon.toFixed(4)
  const footer = document.querySelectorAll('footer a')
  footer[1].href = m.rights
  footer[1].textContent = m.by
  footer[3].href = info.url
  if (!info.original) {
    document.querySelector('header h1').nextSibling.textContent = english ? info.en : info.name
    document.querySelector('header p').hidden = true
    document.querySelector('[data-region="1"]').hidden = true
    document.querySelector('[data-region="3"]').hidden = true
  }
  const renderer = new T.WebGLRenderer({
    canvas: $('c'),
    antialias: true,
    alpha: true,
  })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(29, 1, 0.15, 2000)
  const controls = new OrbitControls(cam, renderer.domElement)
  controls.maxPolarAngle = 1.545
  controls.minDistance = 14
  controls.maxDistance = 1300
  const sun = new T.DirectionalLight(0xfff3df, 2.2)
  sun.castShadow = true
  sun.shadow.bias = -0.0001
  sun.shadow.normalBias = 0.035
  sun.shadow.mapSize.set(2048, 2048)
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff8e5, 0xc3cdc6, 1.85))
  const loader = new GLTFLoader()
  for (const lod of lods) {
    let b = Uint8Array.from(atob(glb[lod]), (c) => c.charCodeAt(0))
    const { scene: group } = await loader.parseAsync(b.buffer, '')
    scenes[lod] = group
    group.children.forEach((obj, i) => {
      const selected = m.slots[i].id === m.swap.id
      if (selected) map[lod] = obj
      obj.geometry.computeVertexNormals()
      obj.material = new T.MeshStandardMaterial({
        roughness: 0.93,
        color: selected ? 0xc0613c : 0x82a5a2,
        side: T.DoubleSide,
      })
      obj.castShadow = true
      obj.receiveShadow = true
      obj.add(
        new T.LineSegments(
          new T.EdgesGeometry(obj.geometry, 24),
          new T.LineBasicMaterial({
            color: selected ? 0x572a11 : 0x243634,
            transparent: true,
            opacity: 0.46,
          }),
        ),
      )
    })
    scene.add(group)
  }
  const base = new T.Mesh(
    new T.PlaneGeometry(2700, 2700),
    new T.MeshStandardMaterial({ color: 0xdeddd0 }),
  )
  base.rotation.x = -Math.PI / 2
  base.position.y = -0.08
  base.receiveShadow = true
  scene.add(base)
  const lines = new T.GridHelper(1200, 120, 0x657670, 0x889b91)
  lines.material.transparent = true
  lines.material.opacity = 0.22
  scene.add(lines)
  let region = 0
  function fit(n) {
    region = n
    const box = new T.Box3()
    m.slots.forEach((s, i) => {
      if (n === 2 || (n === 0 && s.id === m.swap.id) || (n === 1 && i < 2) || (n === 3 && i >= 2)) {
        const b = s.lods['2.2']
        box.expandByPoint(new T.Vector3(...b.min))
        box.expandByPoint(new T.Vector3(...b.max))
      }
    })
    let center = box.getCenter(new T.Vector3()),
      radius = box.getSize(new T.Vector3()).length() * 0.5
    let distance = radius * (n === 2 ? 3.45 : 4.12) * Math.max(1, 1.06 / cam.aspect)
    let v = new T.Vector3(...(n === 2 ? [0.53, 0.85, 1] : [1, 0.78, 0.65])).normalize()
    cam.position.copy(center).addScaledVector(v, distance)
    controls.target.copy(center)
    controls.update()
    sun.target.position.copy(center)
    sun.position.copy(center).add(new T.Vector3(-220, 330, 200))
    let d = radius * 1.48
    Object.assign(sun.shadow.camera, {
      left: -d,
      right: d,
      top: d,
      bottom: -d,
      near: 0.1,
      far: 1100,
    })
    sun.shadow.camera.updateProjectionMatrix()
    document
      .querySelectorAll('[data-region]')
      .forEach((btn) => btn.classList.toggle('on', Number(btn.dataset.region) === n))
    draw()
  }
  function select(lod) {
    const mixed = lod === 'swap'
    let count = 0
    for (const l of lods)
      for (const a of scenes[l].children) {
        a.visible = l === (mixed ? (a === map[l] ? '2.2' : '1.2') : lod)
        if (a.visible) count += a.geometry.attributes.position.count / 3
      }
    $('count').textContent = count.toLocaleString('en-US')
    $('current').textContent = mixed
      ? document.documentElement.lang === 'en'
        ? '1.2 + one 2.2'
        : '1.2 + 单栋 2.2'
      : (document.documentElement.lang === 'en' ? 'All ' : '全部 ') + lod
    document
      .querySelectorAll('[data-lod]')
      .forEach((btn) => btn.classList.toggle('on', btn.dataset.lod === lod))
    draw()
  }
  function draw() {
    renderer.render(scene, cam)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = $('c')
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    fit(region)
  }
  window.addEventListener('resize', resize)
  controls.addEventListener('change', draw)
  document
    .querySelectorAll('[data-region]')
    .forEach((b) => (b.onclick = () => fit(Number(b.dataset.region))))
  document.querySelectorAll('[data-lod]').forEach((b) => (b.onclick = () => select(b.dataset.lod)))
  $('undo').onclick = () => select('1.2')
  $('id').textContent = m.swap.id.split('.').at(-1)
  $('built').textContent = m.slots.find((s) => s.id === m.swap.id).constructed
  resize()
  select('swap')
  document.body.dataset.ready = 'true'
}
open().catch((e) => {
  $('error').hidden = false
  console.error(e)
})

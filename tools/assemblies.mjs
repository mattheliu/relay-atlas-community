import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import index from '../data/references.json' with { type: 'json' }
// The v1 renderer accepts only local, self-contained, static position-buffer GLBs.
const sha = (b) => createHash('sha256').update(b).digest('hex')
const read = (p) => readFile(p, 'utf8')
const js = (
  await build({ entryPoints: ['src/assembly.js'], bundle: true, minify: true, write: false })
).outputFiles[0].text
const template = await read('src/assembly.html')
const pages = {}
for (const pin of index.filter((p) => p.assembly)) {
  const slug = pin.assembly
  assert(/^[a-z0-9-]+$/.test(slug) && !pages['/world/' + slug])
  const base = 'assets/assemblies/' + slug + '/'
  const m = JSON.parse(await read(base + 'manifest.json'))
  const contract = JSON.parse(await read(base + 'registration.json'))
  assert(contract.source === pin.url && contract.rights === m.rights && contract.credit === m.by)
  assert(contract.anchor[0] === pin.lat && contract.anchor[1] === pin.lon && contract.basis)
  assert(
    /^https:\/\//.test(contract.source) &&
      /^https:\/\//.test(contract.rights) &&
      contract.changes === m.modified,
  )
  if (slug !== 'delft') {
    assert(
      /^JL-[A-F0-9]{8}$/.test(contract.review) &&
        contract.rightsEvidence?.startsWith('https://') &&
        contract.reviewerApproval?.startsWith('https://'),
    )
  }
  m.registration = {
    heading: contract.heading,
    en: pin.en,
    name: pin.name,
    lat: pin.lat,
    lon: pin.lon,
    url: pin.url,
    original: slug === 'delft',
  }
  const glb = {}
  assert(
    m.crs && m.axes && m.unit === 'm' && m.origin.length === 3 && m.origin.every(Number.isFinite),
  )
  assert(
    m.license === 'https://creativecommons.org/licenses/by/4.0/' &&
      m.rights.startsWith('https://') &&
      m.by &&
      m.modified,
  )
  assert(
    m.slots.length >= 2 &&
      m.slots.some((s) => s.id === m.swap.id) &&
      m.swap.undo.hash === m.swap.before.hash,
  )
  assert.deepEqual(m.swap.changed, [m.swap.id])
  assert.equal(m.swap.unchangedNeighbors, m.slots.length - 1)
  assert.deepEqual(Object.keys(m.models), ['1.2', '1.3', '2.2'])
  for (const [lod, x] of Object.entries(m.models)) {
    assert(/^[\w.-]+\.glb$/.test(x.filename))
    const binary = await readFile(base + x.filename)
    assert(
      binary.length <= 1500000 &&
        sha(binary) === x.sha256 &&
        binary.toString('ascii', 0, 4) === 'glTF' &&
        binary.readUInt32LE(4) === 2 &&
        binary.readUInt32LE(8) === binary.length,
    )
    const n = binary.readUInt32LE(12),
      g = JSON.parse(binary.toString('utf8', 20, 20 + n))
    assert.equal(g.buffers.length, 1)
    assert(
      !g.buffers[0].uri &&
        !g.animations &&
        !g.images &&
        !g.textures &&
        !g.extensionsUsed &&
        !g.extensionsRequired &&
        !g.materials &&
        !g.skins,
    )
    assert.equal(g.nodes.length, m.slots.length)
    assert.equal(g.scenes.length, 1)
    let tris = 0
    g.nodes.forEach((a, i) => {
      const slot = m.slots[i]
      assert.deepEqual(g.scenes[0].nodes[i], i)
      assert.equal(a.name, slot.id)
      assert.equal(a.mesh, i)
      assert(!a.matrix && !a.scale && !a.rotation && !a.translation && !a.children)
      const mesh = g.meshes[i]
      assert.equal(mesh.primitives.length, 1)
      assert.deepEqual(mesh.primitives[0], { attributes: { POSITION: i }, mode: 4 })
      const v = g.bufferViews[i],
        acc = g.accessors[i]
      assert(
        acc.componentType === 5126 &&
          acc.type === 'VEC3' &&
          acc.bufferView === i &&
          v.buffer === 0 &&
          !v.byteStride &&
          !acc.sparse &&
          !acc.byteOffset,
      )
      assert(acc.count % 3 === 0 && acc.count * 12 === v.byteLength)
      const start = 28 + n + v.byteOffset,
        end = start + v.byteLength
      assert(start >= 28 + n && end <= binary.length)
      for (let p = start; p < end; p += 4) assert(Number.isFinite(binary.readFloatLE(p)))
      const hash = sha(binary.subarray(start, end))
      if (lod === '1.2') assert.equal(hash, m.swap.before.parts[slot.id])
      if (lod === (slot.id === m.swap.id ? '2.2' : '1.2'))
        assert.equal(hash, m.swap.after.parts[slot.id])
      assert.equal(m.swap.before.parts[slot.id], m.swap.undo.parts[slot.id])
      tris += acc.count / 3
    })
    assert.equal(tris, x.triangles)
    glb[lod] = binary.toString('base64')
  }
  const payload = JSON.stringify({ manifest: m, glb }).replaceAll('<', '\\u003c')
  pages['/world/' + slug] =
    template
      .replace('@@MODEL@@', () => payload)
      .replace('@@BUNDLE@@', () => js.replaceAll('</script', '<\\/script')) +
    '\n<!--\n' +
    (await read('node_modules/three/LICENSE')) +
    '\n-->'
}
await mkdir('dist', { recursive: true })
await writeFile('dist/assemblies.js', 'export default ' + JSON.stringify(pages))

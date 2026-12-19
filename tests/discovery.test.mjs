import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleSite, make, signed, catalog } from './discovery.mjs'
import { readFileSync } from 'node:fs'
import { isGenerated } from '../web/creation.mjs'
import refs from '../data/references.json' with { type: 'json' }
import points from '../data/discovery-places.json' with { type: 'json' }
import { reviewBody } from '../web/review.mjs'
test('registry has verified city matches, secure source links and unique records', () => {
  const towns = new Map(
    readFileSync('data/towns.tsv', 'utf8')
      .trim()
      .split('\n')
      .map((x) => {
        const [k, , a, b] = x.split('\t')
        return [k, [+a, +b]]
      }),
  )
  assert(refs.length > 0)
  assert(refs.every((r) => !isGenerated(r)))
  for (const card of catalog) {
    assert(isGenerated(card))
    for (const bad of [
      { creation: 'scan' },
      { medium: 'dataset' },
      { modelSource: '' },
      { model: '' },
      { url: refs[0].url },
      { creation: 'panorama' },
    ])
      assert(!isGenerated({ ...card, ...bad }))
    for (const href of [card.url, card.live].filter(Boolean)) {
      const u = new URL(href)
      assert.equal(u.protocol, 'https:')
      assert(!u.username && !u.password && !u.hash)
      assert(!u.search || u.hostname === 'www.arcgis.com')
    }
    if (card.locationBasis) {
      const point = points[card.cityId]
      assert.deepEqual(
        [card.lat, card.lon, card.place, card.placeEn, card.locationBasis, card.locationSource],
        [point.lat, point.lon, point.place, point.placeEn, point.basis, point.source],
      )
      assert(!towns.has(card.cityId) && /^https:\/\//.test(point.source))
    } else if (!card.assembly) assert.deepEqual([card.lat, card.lon], towns.get(card.cityId))
    if (card.sourceHash) assert.match(card.sourceHash, /^[a-f0-9]{64}$/)
    if (card.checked) assert(card.testNote && card.testNoteEn && card.live)
    if (card.medium === 'viewer') {
      assert(card.live.startsWith('https://sketchfab.com/3d-models/'))
      assert(card.live.endsWith(card.url.split('/').at(-1)))
    }
    assert(card.name && card.author && card.en && card.place && card.placeEn)
    if (card.url.includes('UWindsor')) assert(!card.live)
  }
  assert.equal(new Set(catalog.map((p) => p.url)).size, catalog.length)
})
test('signed discovery never bypasses approval, submissions, ballots or hold', async () => {
  const { db, handle, call, seed, close, sync } = await sampleSite()
  try {
    const row = make(catalog[0].url)
    const push = (arr, t) => signed(handle, arr, t)
    assert.equal((await signed(handle, [row], Date.now(), true)).status, 403)
    assert.equal((await push([row], Date.now() - 300000)).status, 403)
    assert.equal((await push([{ ...row, card: { live: 'https://example.com' } }])).status, 422)
    assert.equal((await push([make('https://example.com/?key=leak')])).status, 422)
    assert.equal((await push([make('http://localhost/')])).status, 422)
    const fresh = make('https://example.org/new-project')
    const privateRows = await push([
      fresh,
      { ...make('https://example.org/new-dataset'), category: 'geometry' },
    ])
    assert.equal(privateRows.results.length, 2)
    assert(privateRows.results.every((r) => !r.publicReview && r.state === 'queued'))
    assert.equal((await (await call('discoveries')).json()).length, 0)
    assert.equal((await push([fresh])).results[0].action, 'unchanged')
    const vols = Array.from({ length: 3 }, (_, i) => i.toString().repeat(64))
    for (const key of vols)
      db.prepare('INSERT INTO volunteers (member,topics,joined) VALUES (?,?,?)')
        .bind(key, JSON.stringify(['campus', 'street', 'heritage']), Date.now())
        .run()
    const a = await seed()
    assert(a.every((r) => r.publicReview && r.action === 'created'))
    const { id } = a[0]
    assert(a[0].assigned > 0)
    const count = () => db.prepare('SELECT count(*) n FROM assignments').first().n
    const n = count()
    assert(n > 0)
    assert((await seed()).every((r) => r.action === 'unchanged'))
    assert.equal(count(), n)
    assert.equal((await (await call('works')).json()).length, 0)
    assert.equal((await (await call('discoveries')).json()).length, catalog.length)
    const peers = []
    for (;;) {
      const page = await (await call('peers?after=' + peers.length)).json()
      assert(page.items.length <= 30)
      peers.push(...page.items.map((i) => i.id))
      if (!page.more) break
      assert(page.items.length > 0 && peers.length < catalog.length)
    }
    assert.deepEqual(peers.sort(), a.map((r) => r.id).sort())
    const first = db.prepare('SELECT * FROM submissions WHERE id=?').bind(id).first()
    const body = reviewBody({
      ...first,
      payload: JSON.parse(first.payload),
      card: JSON.parse(first.card),
    })
    assert(body.includes('系统发现') && !body.includes('Consented'))
    assert.equal((await sync({ action: 'link', id, issue: 8, revision: 0 })).status, 200)
    for (const key of vols) {
      const r = await call('ballot', {
        action: 'vote',
        id,
        key,
        choice: 'yes',
        familiar: true,
        independent: true,
        reason: 'Local test evidence',
        cycle: 1,
      })
      assert.equal(r.status, 200)
    }
    const panel = await (await sync({ action: 'panel', id, issue: 8, revision: 1 })).json()
    assert(panel.ready)
    const changed = await push([{ ...row, fingerprint: 'f'.repeat(64) }], Date.now() + 10)
    assert(changed.results[0].changed)
    assert.deepEqual(
      await (await sync({ action: 'panel', id, issue: 8, revision: 1 })).json(),
      panel,
    )
    const release = {
      action: 'decision',
      id,
      issue: 8,
      revision: 1,
      version: panel.version,
      state: 'published',
    }
    assert.equal((await sync(release)).status, 409)
    assert.equal((await sync({ ...release, rights: 'https://example.org/confirmed' })).status, 409)
    await push([row], Date.now() + 150)
    assert.equal((await sync({ ...release, rights: 'https://example.org/confirmed' })).status, 200)
    assert.equal((await (await call('works')).json()).length, 1)
    assert.equal((await (await call('discoveries')).json()).length, catalog.length - 1)
    for (const [i, state] of ['withdrawn', 'declined'].entries()) {
      const t = a[i + 1].id
      await sync({ action: 'link', id: t, issue: 20 + i, revision: 0 })
      assert.equal(
        (await sync({ action: 'decision', id: t, issue: 20 + i, revision: 1, state })).status,
        200,
      )
    }
    const again = await seed()
    assert.deepEqual(
      again.slice(0, 3).map((x) => x.state),
      ['published', 'withdrawn', 'declined'],
    )
    assert.equal((await (await call('discoveries')).json()).length, catalog.length - 3)
    assert.equal((await push([{ ...fresh, key: 'f'.repeat(64) }])).results[0].action, 'existing')
  } finally {
    close()
  }
})
test('legacy field captures stay available as references with the previous ballot history untouched', async () => {
  const { db, handle, call, close, sync } = await sampleSite()
  try {
    const ref = refs.find((x) => x.assembly === 'delft')
    const url = ref.url
    const item = make(url)
    const { id } = (await signed(handle, [item])).results[0]
    const old = JSON.stringify({ ...ref, discovered: true })
    db.prepare(
      "UPDATE submissions SET card=?,state='review',peer=1,issue=19,topic='street' WHERE id=?",
    )
      .bind(old, id)
      .run()
    db.prepare(
      "INSERT INTO ballots (target,voter,choice,familiar,reason,changed,nonce) VALUES (?,'v','no',1,'audit',1,'n')",
    )
      .bind(id)
      .run()
    const key = '3'.repeat(64)
    const snapshot = () => ({
      row: db
        .prepare('SELECT card,issue,revision,cycle,peer FROM submissions WHERE id=?')
        .bind(id)
        .first(),
      ballots: db.prepare('SELECT * FROM ballots WHERE target=?').bind(id).all().results,
    })
    const before = snapshot()
    assert.equal((await signed(handle, [item], Date.now() + 10)).results[0].publicReview, false)
    assert.deepEqual(await (await call('discoveries')).json(), [])
    assert.deepEqual((await (await call('peers')).json()).items, [])
    assert.equal((await call('ballot', { action: 'read', id, key })).status, 404)
    assert.equal(
      (
        await call('ballot', {
          action: 'vote',
          id,
          key,
          cycle: 1,
          choice: 'yes',
          reason: 'test fixture',
          independent: true,
          familiar: true,
        })
      ).status,
      404,
    )
    assert.deepEqual(
      (await (await call('desk', { action: 'join', key, topics: ['街区'] })).json()).jobs,
      [],
    )
    assert.equal(
      (
        await sync({
          action: 'decision',
          id,
          issue: 19,
          revision: 0,
          state: 'published',
          rights: 'https://example.org/proof',
        })
      ).status,
      409,
    )
    assert.deepEqual(snapshot(), before)
  } finally {
    close()
  }
})
test('enrich pre-existing AI works without rewriting their review history', async () => {
  const { db, call, handle, close } = await sampleSite()
  try {
    const r = catalog.find((x) => x.model === 'GPT-6.3 Astra' && x.checked)
    const item = make(r.url)
    const { id } = (await signed(handle, [item])).results[0]
    const { sourceHash, creation, modelSource, model, ...old } = r
    const stored = JSON.stringify({ ...old, discovered: true })
    db.prepare('UPDATE submissions SET card=? WHERE id=?').bind(stored, id).run()
    const [current] = await (await call('discoveries')).json()
    assert.equal(current.model, model)
    assert.equal(current.modelSource, modelSource)
    assert.equal(current.id, id)
    assert.equal(
      db.prepare('SELECT card FROM submissions WHERE id=?').bind(id).first().card,
      stored,
    )
  } finally {
    close()
  }
})

test('verified revisions promote in place and preserve holds, votes and owner decisions', async () => {
  const { db, handle, call, close } = await sampleSite()
  try {
    const batch = catalog
      .filter((x) => x.sourceHash)
      .slice(0, 5)
      .map((x) => make(x.url))
    assert.equal(batch.length, 5)
    const t = Date.now() - 2000
    const privateBatch = batch.map((x) => ({ ...x, fingerprint: '0'.repeat(64) }))
    const delivered = await signed(handle, privateBatch, t)
    const ids = delivered.results.map((v) => v.id)
    assert(delivered.results.every((r) => !r.publicReview))
    for (let i = 0; i < ids.length; i++)
      db.prepare("UPDATE submissions SET state='review',issue=? WHERE id=?")
        .bind(i + 31, ids[i])
        .run()
    db.prepare("UPDATE submissions SET request='withdraw' WHERE id=?").bind(ids[1]).run()
    db.prepare('UPDATE submissions SET command_id=7 WHERE id=?').bind(ids[2]).run()
    db.prepare("UPDATE submissions SET state='withdrawn' WHERE id=?").bind(ids[3]).run()
    db.prepare(
      "INSERT INTO ballots (target,voter,choice,familiar,reason,changed,nonce) VALUES (?,'v','no',1,'audit',1,'n')",
    )
      .bind(ids[4])
      .run()
    const result = await signed(handle, batch, t + 100)
    assert.deepEqual(
      result.results.map((r) => r.id),
      ids,
    )
    assert.deepEqual(
      result.results.map((r) => r.publicReview),
      [true, false, false, false, false],
    )
    const snapshot = () =>
      db.prepare('SELECT card,issue,cycle,state FROM submissions WHERE id=?').bind(ids[0]).first()
    const s = snapshot()
    assert.equal(s.issue, 31)
    assert.equal(s.state, 'review')
    assert.equal(s.cycle, 2)
    assert(!('sourceHash' in JSON.parse(s.card)))
    assert.equal((await (await call('works')).json()).length, 0)
    assert.equal((await (await call('discoveries')).json()).length, 1)
    await signed(handle, batch, t + 200)
    assert.deepEqual(snapshot(), s)
    assert.equal(db.prepare('SELECT count(*) n FROM ballots').first().n, 1)
  } finally {
    close()
  }
})

test('a late author submission blocks promotion of the same source', async () => {
  const { db, handle, close } = await sampleSite()
  try {
    const item = make(catalog.find((x) => x.sourceHash).url)
    const t = Date.now() - 500
    await signed(handle, [{ ...item, fingerprint: '0'.repeat(64) }], t)
    const author = JSON.stringify({ url: item.url, name: 'My project' })
    db.prepare(
      "INSERT INTO submissions(id,receipt,created,payload,card) VALUES ('author','author',1,'{}',?)",
    )
      .bind(author)
      .run()
    const { results } = await signed(handle, [item], t + 50)
    assert.equal(results[0].publicReview, false)
    assert.equal(db.prepare("SELECT card FROM submissions WHERE id='author'").first().card, author)
  } finally {
    close()
  }
})

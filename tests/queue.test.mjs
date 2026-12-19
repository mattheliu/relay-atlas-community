import refs from '../data/references.json' with { type: 'json' }
import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, sample } from './queue.mjs'
import { decision as evaluate, reviewBody } from '../web/review.mjs'
test('Public intake is isolated, consented, revocable and idempotent', async () => {
  const { call, sync, close } = await fixture()
  const v = sample()
  const check = () => call('check', { key: v.key }).then((r) => r.json())
  const works = () => call('works').then((r) => r.json())
  assert.equal((await call('submit', v, { origin: 'https://unrelated.org' })).status, 403)
  assert.equal((await call('review', { action: 'queue' })).status, 403)
  for (const patch of [
    { point: { lat: 91, lon: 100 } },
    { trap: 'bot' },
    { entry: { ...v.entry, source: 'javascript:alert()' } },
    { entry: { ...v.entry, credit: '先不公开' } },
    { place: '<b>' },
  ]) {
    assert.equal((await call('submit', { ...v, ...patch })).status, 422)
  }
  const r = await call('submit', v)
  assert.equal(r.status, 201)
  const info = await r.json()
  assert.deepEqual(info, await check())
  assert.deepEqual(await (await call('submit', v)).json(), info)
  const [item] = await (await sync({ action: 'queue' })).json()
  assert.equal(item.id, info.id)
  assert(!JSON.stringify(item).includes(v.key))
  assert.deepEqual(await works(), [])
  const action = { id: item.id, issue: 9, revision: 0 }
  assert.equal((await sync({ ...action, action: 'link' })).status, 200)
  assert.equal((await check()).state, 'review')
  assert.deepEqual(await works(), [])
  assert.equal(
    (await sync({ ...action, action: 'decision', state: 'published', revision: 1 })).status,
    200,
  )
  assert.deepEqual(await works(), [
    {
      id: info.id,
      name: 'Park',
      author: 'Moss',
      place: 'City',
      lat: v.point.lat,
      lon: v.point.lon,
      url: v.entry.source,
    },
  ])
  assert.equal((await call('withdraw', { key: v.key })).status, 200)
  assert.equal(
    (await sync({ ...action, action: 'decision', state: 'published', revision: 3 })).status,
    409,
  )
  assert.deepEqual(await works(), [])
  assert.equal((await check()).state, 'withdrawn')
  close()
})
test('Private notes can never become visible, anonymous credit drops nickname, and rate limits apply', async () => {
  const { call, sync, close } = await fixture()
  const v = sample()
  v.entry.credit = '匿名致谢'
  const info = await (await call('submit', { ...v, consent: false })).json()
  const [item] = await (await sync({ action: 'queue' })).json()
  assert.equal(item.card, null)
  assert(!JSON.stringify(item).includes('Moss'))
  await sync({ id: info.id, issue: 2, revision: 0, action: 'link' })
  await sync({ id: info.id, issue: 2, revision: 1, action: 'decision', state: 'published' })
  assert.deepEqual(await (await call('works')).json(), [])
  assert.equal((await (await call('check', { key: v.key })).json()).state, 'accepted')
  for (let i = 0; i < 11; i++)
    assert.equal(
      (await call('submit', sample(), { 'cf-connecting-ip': '192.0.2.1' })).status,
      i === 10 ? 429 : 201,
    )
  close()
})
test('Independent votes, subject expertise, owner approval and withdrawal', () => {
  let n = 0
  const c = (id, body, assoc = 'COLLABORATOR') => ({
    id: ++n,
    user: { id, type: 'User' },
    body,
    author_association: assoc,
    created_at: '2026-12-01',
    updated_at: '2026-12-01',
  })
  const owner = 900000
  const votes = [
    c(1, '/approve local'),
    c(2, '/approve local'),
    c(1, '/approve local'),
    c(8, '/approve', 'NONE'),
  ]
  assert.equal(decision([...votes, c(owner, '/publish')]), 'review')
  votes.push(c(3, '/reject'))
  assert.equal(decision([...votes, c(3, '/publish')]), 'review')
  votes.push(c(owner, '/publish'))
  assert.equal(decision(votes), 'published')
  assert.equal(decision([...votes, c(1, '/abstain')]), 'review')
  assert.equal(decision([...votes, c(owner, '/withdraw')]), 'withdrawn')
  assert(
    !reviewBody({
      id: 'JL-12345678',
      payload: { note: '@issuer </script> \x60\x60\x60' },
    }).includes('@issuer'),
  )
})

function decision(...args) {
  return evaluate(...args, 900000)
}

test('reference URLs are accepted as private tips only', async () => {
  const { call, close } = await fixture()
  try {
    const v = sample()
    v.entry.source = refs.find((x) => x.assembly).url
    const scan = refs.find((x) => x.metadataURL).metadataURL.split('/').pop()
    const arc = new URL(refs.find((x) => x.url.includes('arcgis.com')).url)
    for (const source of [
      v.entry.source,
      v.entry.source.replace(/\/$/, '') + '?utm_source=share#view',
      'https://sketchfab.com/models/' + scan + '/embed',
      'https://www.arcgis.com/home/webscene/viewer.html?webscene=' + arc.searchParams.get('id'),
    ]) {
      const entry = { ...v.entry, source }
      assert.equal((await call('submit', { ...v, entry, peer: true })).status, 422)
    }
    assert.equal((await call('submit', { ...v, consent: false, peer: false })).status, 201)
    assert.deepEqual((await (await call('peers')).json()).items, [])
  } finally {
    close()
  }
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture, sample } from './queue.mjs'
import { moderation, due } from '../web/review.mjs'
const body = async (promise) => {
  const r = await promise
  assert.ok(r.ok, 'status ' + r.status)
  return r.json()
}
const device = () => sample().key
const cast = (id, key, cycle = 1, more = {}) => ({
  action: 'vote',
  id,
  key,
  cycle,
  independent: true,
  choice: 'yes',
  familiar: true,
  reason: 'PRIVATE_REVIEW_TEXT',
  ...more,
})
const entry = (more = {}) => ({
  ...sample(),
  device: device(),
  peer: true,
  topic: 'campus',
  watch: true,
  ...more,
})
test('Match only shared fields, widen at 24/72 hours, skip, opt out and respect conflicts', async (t) => {
  const { db, call, sync, close } = await fixture()
  t.after(close)
  const people = Array.from({ length: 11 }, device)
  const act = (key, action = 'read', rest = {}) => body(call('desk', { key, action, ...rest }))
  for (const k of people) await act(k, 'join', { topics: ['校园'] })
  const other = device()
  await act(other, 'join', { topics: ['NOTE'] })
  const item = entry({ device: people[0] })
  await body(call('submit', entry({ peer: false })))
  const { id } = await body(call('submit', item))
  const seen = async () =>
    (await Promise.all(people.map((k) => act(k)))).flatMap((p, i) =>
      p.jobs.map((j) => ({ ...j, i })),
    )
  const first = await seen()
  assert.equal(first.length, 3)
  assert.equal(
    first.some((v) => v.i === 0),
    false,
  )
  assert.equal((await act(other)).jobs.length, 0)
  assert(!/Moss|TEST_NOTE|34.34/.test(JSON.stringify(first)))
  await act(people[first[0].i], 'skip', { id, cycle: 1 })
  assert.equal((await seen()).length, 3)
  assert(!(await seen()).some((j) => j.i === first[0].i))
  for (const [hours, n, phase] of [
    [25, 5, 'quiet'],
    [73, 8, 'late'],
  ]) {
    await db
      .prepare('UPDATE submissions SET created=? WHERE id=?')
      .bind(Date.now() - hours * 3600000, id)
      .run()
    await body(sync({ action: 'dispatch', after: 0 }))
    const rows = await seen()
    assert.equal(rows.length, n)
    assert.equal(rows[0].phase, phase)
  }
  assert.equal((await act(people[0])).notices.length, 1)
  await act(people[0], 'unwatch', { id })
  assert.equal((await act(people[0])).notices.length, 0)
  await act(people[0], 'leave')
  assert.deepEqual((await act(people[0])).topics, [])
  await body(call('withdraw', { key: item.key }))
  assert.equal((await seen()).length, 0)
})
test('Private work requires separate opt-in; receipt feedback, new round, stale commands and reversible credits', async (t) => {
  const { call, sync, close } = await fixture()
  t.after(close)
  const data = entry({ peer: false })
  const { id } = await body(call('submit', data))
  const { key, device: author } = data
  const check = () => body(call('check', { key }))
  const revise = (obj) => call('revise', { key, device: author, ...obj })
  assert.equal((await revise({ action: 'open', revision: 0 })).status, 422)
  await body(revise({ action: 'open', revision: 0, consent: true }))
  await body(sync({ action: 'link', revision: 1, id, issue: 2 }))
  const reviewer = device()
  assert.equal((await call('ballot', cast(id, author, 2))).status, 403)
  await body(call('ballot', cast(id, reviewer, 2, { credit: true, nick: '柳树', advice: 'date' })))
  let info = await check()
  assert.deepEqual(info.advice, ['date'])
  assert(!/PRIVATE_REVIEW_TEXT|柳树|yes/.test(JSON.stringify(info)))
  const request = {
    action: 'feedback',
    kind: 'request',
    message: '请给出建筑年代',
    issue: 2,
    id,
    revision: 2,
    command: 2,
  }
  await body(sync(request))
  assert.equal((await sync(request)).status, 409)
  assert.equal((await check()).request, request.message)
  assert.equal((await body(call('peers'))).items.length, 0)
  assert.equal((await call('ballot', cast(id, device(), 2))).status, 404)
  assert.equal(
    (
      await revise({
        action: 'reply',
        revision: 3,
        note: 'Added 2005 material',
        url: 'https://example.org/new',
      })
    ).status,
    422,
  )
  const update = {
    action: 'reply',
    revision: 3,
    note: 'Added 2005 material',
    url: 'https://example.org/new',
    consent: true,
  }
  const fixed = await body(revise(update))
  assert.equal(fixed.id, id)
  assert.equal(fixed.cycle, 3)
  assert.equal(fixed.total, 0)
  assert.equal((await revise(update)).status, 409)
  assert.equal((await call('ballot', cast(id, reviewer, 2))).status, 409)
  assert.equal((await body(call('peers'))).items[0].url, update.url)
  const source = await body(sync({ action: 'revision', id, issue: 2, revision: 4 }))
  assert.equal(source.payload.supplement, update.note)
  await body(call('ballot', cast(id, reviewer, 3, { nick: '柳树', credit: true })))
  await body(call('ballot', cast(id, device(), 3, { nick: 'NoConsent' })))
  await body(call('ballot', cast(id, device(), 3)))
  assert.deepEqual(await body(call('credits')), [])
  const version = (await body(sync({ action: 'panel', id, issue: 2, revision: 4 }))).version
  await body(sync({ action: 'decision', state: 'published', id, issue: 2, revision: 4, version }))
  assert.deepEqual(await body(call('credits')), [{ id, nick: '柳树' }])
  await body(call('desk', { action: 'hide', key: device(), id }))
  assert.equal((await body(call('credits'))).length, 1)
  await body(call('desk', { action: 'hide', key: reviewer, id }))
  assert.deepEqual(await body(call('credits')), [])
  assert.equal((await check()).state, 'published')
})
test('Author message commands require an unchanged owner comment and matching round', () => {
  const user = { id: 27, type: 'User' }
  const cmd = {
    id: 4,
    user,
    created_at: 'a',
    updated_at: 'a',
    body: '/feedback 2 Please check the date.',
  }
  const row = { cycle: 2, command_id: 2 }
  assert.equal(moderation([cmd], 27, row).kind, 'feedback')
  assert(!moderation([cmd], 26, row))
  assert(!moderation([{ ...cmd, updated_at: 'b' }], 27, row))
  assert(!moderation([cmd], 27, { ...row, cycle: 3 }))
  assert(!moderation([cmd], 27, { ...row, command_id: 4 }))
  assert.match(due({ created: 0 }, { yes: 0, no: 0 }, 25 * 3600000), /24/)
  assert.match(due({ created: 0 }, { yes: 1, no: 0 }, 73 * 3600000), /72/)
})
test('Archive credit requires explicit request and confirmation per revision', async (t) => {
  const { call, sync, close } = await fixture()
  t.after(close)
  const key = device()
  await body(call('ballot', cast('g02', key, 1, { nick: 'Lin', credit: true })))
  const [note] = await body(sync({ action: 'catalog' }))
  assert(note.creditCode)
  assert.deepEqual(await body(call('credits')), [])
  const confirm = { action: 'credit', code: note.creditCode }
  await body(sync(confirm))
  assert.deepEqual(await body(call('credits')), [{ id: 'g02', nick: 'Lin' }])
  await body(call('ballot', cast('g02', key, 1, { nick: 'Mei', credit: true })))
  await body(sync(confirm))
  assert.deepEqual(await body(call('credits')), [])
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture, sample } from './queue.mjs'
import { webDecision as evaluate, tally } from '../web/review.mjs'
const cast = (id, key, choice = 'yes', familiar = true) => ({
  id,
  key,
  action: 'vote',
  independent: true,
  choice,
  familiar,
  reason: '核对了原帖中钟楼与校门的相对位置。',
})
const body = async (p) => (await p).json()
test('Only explicit peer previews, own ballot controls, fresh quorum and immutable release', async () => {
  const { call, sync, close } = await fixture()
  const device = sample().key
  try {
    await call('submit', sample())
    const data = sample()
    const { id } = await body(call('submit', { ...data, peer: true, device }))
    assert.equal(
      (await call('submit', { ...sample(), consent: false, peer: true, device })).status,
      422,
    )
    const list = await body(call('peers'))
    assert.deepEqual(list.items, [
      { id, name: 'Park', place: 'City', url: 'https://example.org/view' },
    ])
    assert.equal((await call('ballot', cast(id, device))).status, 403)
    const key = sample().key
    assert.equal((await call('ballot', { ...cast(id, key), independent: false })).status, 422)
    assert.equal(
      (await call('ballot', { ...cast(id, key), reason: 'buyer@example.org' })).status,
      422,
    )
    assert.equal(
      (await call('ballot', cast(id, key), { origin: 'https://other.test' })).status,
      403,
    )
    assert.equal((await body(call('ballot', cast(id, key)))).yes, 1)
    const edit = await body(call('ballot', cast(id, key, 'no')))
    assert.equal(edit.total, 1)
    assert.equal(edit.no, 1)
    const outsider = await body(call('ballot', { id, key: sample().key, action: 'read' }))
    assert.equal(outsider.mine, null)
    assert.equal(outsider.no, undefined)
    assert(!JSON.stringify(outsider).includes('钟楼'))
    const undo = await body(call('ballot', { id, key, action: 'undo' }))
    assert.equal(undo.total, 0)
    const row = { id, revision: 1, issue: 10 }
    await sync({ ...row, action: 'link', revision: 0 })
    const panel = () => body(sync({ ...row, action: 'panel' }))
    const publish = (version) => sync({ ...row, action: 'decision', state: 'published', version })
    await call('ballot', cast(id, key))
    await call('ballot', cast(id, sample().key))
    assert.equal((await publish((await panel()).version)).status, 409)
    await call('ballot', cast(id, sample().key, 'no', false))
    const vote = await panel()
    assert.equal(vote.ready, true)
    assert.equal(vote.reviews.length, 3)
    assert(!tally(vote, id, 'https://example.com').includes(key))
    const cmd = { user: { type: 'User', id: 900000 }, id: 9, body: '/publish ' + vote.version }
    assert.equal(webDecision([cmd], vote), 'published')
    assert.equal(webDecision([{ ...cmd, body: '/publish' }], vote), 'review')
    assert.equal(webDecision([{ ...cmd, user: { type: 'User', id: 1 } }], vote), 'review')
    await call('ballot', cast(id, key, 'no'))
    assert.equal((await publish(vote.version)).status, 409)
    await call('ballot', cast(id, key))
    assert.equal((await publish(vote.version)).status, 409)
    const fresh = await panel()
    assert.equal(webDecision([cmd], fresh), 'review')
    assert.equal((await publish(fresh.version)).status, 200)
    assert.equal((await body(call('works')))[0].author, 'Moss')
    assert.equal((await body(call('peers'))).items.length, 0)
    assert.equal((await call('ballot', cast(id, key))).status, 404)
    await call('withdraw', { key: data.key })
    assert.equal((await body(call('works'))).length, 0)
  } finally {
    close()
  }
})
test('Archive checks never count as new works and never leak browser keys', async () => {
  const { call, sync, close } = await fixture()
  const key = sample().key
  try {
    assert.equal((await call('ballot', cast('invalid', key))).status, 400)
    assert.equal((await call('ballot', cast('g02', key))).status, 200)
    const rows = await body(sync({ action: 'catalog' }))
    assert.equal(rows[0].target, 'g02')
    assert(!JSON.stringify(rows).includes(key))
    await call('ballot', { action: 'undo', id: 'g02', key })
    assert.equal((await body(sync({ action: 'catalog' }))).length, 0)
  } finally {
    close()
  }
})

function webDecision(...args) {
  return evaluate(...args, 900000)
}

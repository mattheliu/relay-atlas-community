import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture, sample } from './queue.mjs'
const repo = 'example/inbox',
  repoId = 111111

test('CI opens each private issue once and publishes only after eligible votes plus owner release', async () => {
  const { call, sync, close } = await fixture()
  const first = sample(),
    second = sample()
  await call('submit', first)
  await call('submit', { ...second, consent: false })
  const old = global.fetch
  const env = {
    RELAY_SYNC: 'test-key',
    GITHUB_TOKEN: 'test-token',
    GITHUB_REF: 'refs/heads/main',
    INBOX_OWNER: '900000',
    INBOX_ID: String(repoId),
    INBOX_REPOSITORY: repo,
    GITHUB_REPOSITORY: repo,
  }
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]))
  Object.assign(process.env, env)
  const issues = [],
    comments = []
  let broken = false
  global.fetch = async (url, opts) => {
    const data = opts.body ? JSON.parse(opts.body) : undefined
    if (url.startsWith('https://relay-atlas.leonliuzx.chatgpt.site/api/review')) {
      assert.equal(opts.headers.Authorization, undefined)
      assert.equal(opts.headers['X-Relay-Key'], 'test-key')
      return sync(data)
    }
    const root = 'https://api.github.com/repos/' + repo
    assert(url.startsWith(root))
    assert.equal(opts.headers['X-Relay-Key'], undefined)
    assert.equal(opts.headers.Authorization, 'Bearer test-token')
    const path = url.slice(root.length).split('?')[0]
    if (!path)
      return Response.json({ id: repoId, full_name: repo, private: true, has_issues: true })
    if (path === '/issues' && data) {
      const issue = { ...data, number: issues.length + 1, user: { login: 'github-actions[bot]' } }
      issues.push(issue)
      return Response.json(issue)
    }
    if (path === '/issues') return Response.json(issues)
    if (path.endsWith('/comments') && data) {
      const record = {
        scope: path,
        id: 1000 + comments.length,
        body: data.body,
        user: { login: 'github-actions[bot]', type: 'Bot' },
      }
      comments.push(record)
      return Response.json(record)
    }
    if (path.startsWith('/issues/comments/') && opts.method === 'PATCH') {
      const record = comments.find((c) => c.id === Number(path.split('/').at(-1)))
      record.body = data.body
      return Response.json(record)
    }
    if (path.endsWith('/comments'))
      return Response.json(comments.filter((c) => !c.scope || c.scope === path))
    if (path === '/issues/1' && broken) return Response.json({}, { status: 410 })
    return Response.json(issues[Number(path.split('/')[2]) - 1])
  }
  let n = 0
  const run = () => import('../tools/sync.mjs?test=' + ++n)
  const check = async (x) => (await (await call('check', { key: x.key })).json()).state
  const vote = (id, body) =>
    comments.push({
      id: comments.length + 1,
      user: { id, type: 'User' },
      author_association: 'COLLABORATOR',
      body,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    })
  try {
    await run()
    await run()
    assert.equal(issues.length, 2)
    assert(!JSON.stringify(issues).includes(first.key))
    assert.equal(await check(first), 'review')
    vote(7, '/approve local')
    vote(8, '/reject local')
    vote(9, '/approve')
    await run()
    assert.equal(await check(first), 'review')
    vote(900000, '/publish')
    broken = true
    await assert.rejects(run(), /1 item/)
    assert.equal(await check(second), 'accepted')
    broken = false
    await run()
    assert.equal(await check(first), 'published')
    assert.equal((await (await call('works')).json()).length, 1)
    vote(7, '/abstain')
    await run()
    assert.equal(await check(first), 'review')
    assert.equal((await (await call('works')).json()).length, 0)
    const entry = sample()
    const { id } = await (
      await call('submit', { ...entry, device: sample().key, peer: true })
    ).json()
    await run()
    vote(900000, '/feedback 1 Please add your source.')
    await run()
    const followup = await (await call('check', { key: entry.key })).json()
    assert.equal(followup.message, 'Please add your source.')
    const bot = comments.find((c) => c.body.includes('Quorum not reached'))
    assert(bot.body.includes('Quorum not reached'))
    for (let i = 0; i < 3; i++) {
      const cast = await call('ballot', {
        action: 'vote',
        id,
        key: sample().key,
        choice: i ? 'yes' : 'no',
        independent: true,
        familiar: i > 0,
        reason: 'Checked the campus layout.',
      })
      assert.equal(cast.status, 200)
    }
    await run()
    assert.equal(await check(entry), 'review')
    const command = bot.body.match(/\/publish [a-f0-9]{12}/)[0]
    assert(!bot.body.includes(entry.key))
    vote(900000, command)
    await run()
    assert.equal(await check(entry), 'published')
    await run()
    assert.equal(await check(entry), 'published')
    assert.equal(comments.filter((c) => c.id === bot.id).length, 1)
  } finally {
    global.fetch = old
    for (const [k, v] of Object.entries(saved))
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    close()
  }
})

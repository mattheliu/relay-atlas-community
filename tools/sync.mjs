import {
  reviewBody,
  tag,
  decision,
  webDecision,
  webTag,
  tally,
  archiveBody,
} from '../web/review.mjs'
// Run only from a trusted, separately configured private inbox.
const repo = process.env.INBOX_REPOSITORY
const repoId = Number(process.env.INBOX_ID)
const owner = Number(process.env.INBOX_OWNER)
if (
  !/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+$/.test(repo || '') ||
  ![repoId, owner].every((v) => Number.isSafeInteger(v) && v > 0)
)
  throw Error('Private inbox configuration missing')
const origin = 'https://relay-atlas.leonliuzx.chatgpt.site'
const gh = 'https://api.github.com/repos/' + repo
const key = process.env.RELAY_SYNC,
  token = process.env.GITHUB_TOKEN
if (
  !key ||
  !token ||
  process.env.GITHUB_REPOSITORY !== repo ||
  process.env.GITHUB_REF !== 'refs/heads/main'
)
  throw Error('Unexpected runner context')
async function call(url, headers, data, method) {
  const r = await fetch(url, {
    method: method || (data ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...headers },
    redirect: 'error',
    signal: AbortSignal.timeout(25000),
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!r.ok || !r.headers.get('content-type')?.includes('json'))
    throw Error((url.startsWith(gh) ? 'GitHub' : 'Site') + ' returned ' + r.status)
  return r.json()
}
const api = (route = '', body) => call(gh + route, { Authorization: 'Bearer ' + token }, body)
const update = (route, body) =>
  call(gh + route, { Authorization: 'Bearer ' + token }, { body }, 'PATCH')
const sync = (action, data = {}) =>
  call(origin + '/api/review', { 'X-Relay-Key': key }, { action, ...data })
async function all(path) {
  const arr = []
  for (let p = 1; ; p++) {
    const r = await api(path + (path.includes('?') ? '&' : '?') + 'per_page=100&page=' + p)
    arr.push(...r)
    if (r.length < 100) return arr
  }
}
const meta = await api()
if (meta.id !== repoId || meta.private !== true || meta.full_name !== repo || !meta.has_issues)
  throw Error('Private repository required')
const queue = await sync('queue')
const issues = await all('/issues?state=all&creator=github-actions%5Bbot%5D')
let opened = 0,
  changed = 0,
  checked = 0
const isReview = (i, id) =>
  !i.pull_request && i.user?.login === 'github-actions[bot]' && i.body?.startsWith(tag(id))
// A withdrawn submission or damaged issue must not block the remaining queue.
// Never send response bodies or raw exception messages to workflow logs.
let failures = 0
for (const r of queue) {
  try {
    let item = issues.find((i) => isReview(i, r.id))
    if (!item) {
      item = await api('/issues', {
        title: '[Atlas] ' + r.id + ' · 同行评审 / Peer review',
        body: reviewBody(r),
      })
      opened++
    }
    if (!isReview(item, r.id)) throw Error('Unexpected issue owner')
    await sync('link', { id: r.id, issue: item.number, revision: r.revision })
  } catch {
    failures++
    console.warn('A queue item could not be bound. Check the inbox and retry.')
  }
}
try {
  const notes = await sync('catalog')
  const item = issues.find((i) => isReview(i, 'catalog'))
  if (notes.length || item) {
    const body = archiveBody(notes)
    if (!item) await api('/issues', { title: '[Atlas] 作品录校对 / Catalogue checks', body })
    else if (item.body !== body) await update('/issues/' + item.number, body)
  }
} catch {
  failures++
  console.warn('Check the catalogue digest.')
}
let after = 0
for (;;) {
  const rows = await sync('list', { after })
  for (const { id, issue, state, revision, peer } of rows) {
    after = issue
    try {
      const item = await api('/issues/' + issue)
      if (!isReview(item, id)) throw Error('Check review issue #' + issue)
      const comments = await all('/issues/' + issue + '/comments')
      const panel = peer ? await sync('panel', { id, issue, revision }) : null
      if (panel && state === 'review') {
        const old = comments.find(
          (c) => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(webTag),
        )
        const body = tally(panel, id, origin)
        if (!old) await api('/issues/' + issue + '/comments', { body })
        else if (old.body !== body) await update('/issues/comments/' + old.id, body)
      }
      const result = panel ? webDecision(comments, panel, owner) : decision(comments, owner)
      checked++
      if (result === state || (state === 'accepted' && result === 'published')) continue
      await sync('decision', { id, issue, revision, state: result, version: panel?.version })
      changed++
    } catch {
      failures++
      console.warn('Check access and the original marker on review issue #' + issue)
    }
  }
  if (rows.length < 100) break
}
console.log(
  'Queue ' + queue.length + ', opened ' + opened + ', reviewed ' + checked + ', changed ' + changed,
)
if (failures) throw Error(failures + ' item(s) need attention. Other items were processed.')

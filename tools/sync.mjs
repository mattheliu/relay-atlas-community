import {
  reviewBody,
  tag,
  decision,
  webDecision,
  webTag,
  tally,
  archiveBody,
  moderation,
  ownerCommand,
  due,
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
let queue = await sync('queue'),
  total = 0
const issues = await all('/issues?state=all&creator=github-actions%5Bbot%5D')
let opened = 0,
  changed = 0,
  checked = 0
const isReview = (i, id) =>
  !i.pull_request && i.user?.login === 'github-actions[bot]' && i.body?.startsWith(tag(id))
// A withdrawn submission or damaged issue must not block the remaining queue.
// Never send response bodies or raw exception messages to workflow logs.
let failures = 0
for (let batch = 0; batch < 6 && queue.length; batch++) {
  total += queue.length
  for (const r of queue) {
    try {
      let item = issues.find((i) => isReview(i, r.id))
      if (!item) {
        item = await api('/issues', {
          title:
            '[Atlas] ' +
            r.id +
            (r.payload?.origin === 'discovery'
              ? r.payload.category === 'geometry'
                ? ' · 资产核验 / Geometry'
                : r.peer
                  ? ' · 发现待评 / Discovery'
                  : ' · 内部核验 / Source check'
              : ' · 同行评审 / Peer review'),
          body: reviewBody(r),
        })
        issues.push(item)
        opened++
      }
      if (!isReview(item, r.id)) throw Error('Unexpected issue owner')
      await sync('link', { id: r.id, issue: item.number, revision: r.revision })
    } catch {
      failures++
      console.warn('A queue item could not be bound. Check the inbox and retry.')
    }
  }
  if (queue.length < 20 || failures) break
  queue = await sync('queue')
  if (batch === 5 && queue.length) console.warn('Intake backlog remains after six batches')
}
for (let offset = 0; offset < 2500; offset += 25) {
  const jobs = await sync('dispatch', { after: offset })
  if (jobs.length < 25) break
}
try {
  const notes = await sync('catalog')
  const item = issues.find((i) => isReview(i, 'catalog'))
  if (notes.length || item) {
    if (item && notes.some((n) => n.creditCode)) {
      const comments = await all('/issues/' + item.number + '/comments')
      const codes = new Set(comments.map((c) => ownerCommand(c, owner)))
      for (const note of notes)
        if (note.creditCode && codes.has('/credit ' + note.creditCode)) {
          await sync('credit', { code: note.creditCode })
          note.creditCode = ''
        }
    }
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
  for (const row of rows) {
    const { id, issue, state, peer, cycle, mapped } = row
    let { revision } = row
    after = issue
    try {
      const item = await api('/issues/' + issue)
      if (!isReview(item, id)) throw Error('Check review issue #' + issue)
      const comments = await all('/issues/' + issue + '/comments')
      if (state === 'review' && cycle > 1) {
        const fresh = await sync('revision', { id, issue, revision })
        const body = reviewBody({ ...fresh, id })
        if (item.body !== body) await update('/issues/' + issue, body)
      }
      if (state === 'review') {
        const op = moderation(comments, owner, row)
        if (op) {
          await sync('feedback', { id, issue, revision, ...op })
          revision++
          if (op.kind === 'request') row.request = op.message
        }
      }
      const panel = peer ? await sync('panel', { id, issue, revision }) : null
      const alert = due(row, panel)
      if (
        state === 'review' &&
        (panel || row.request || !mapped || cycle > 1 || Date.now() - row.created >= 72 * 3600000)
      ) {
        const old = comments.find(
          (c) => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(webTag),
        )
        const body =
          (panel ? tally({ ...panel, paused: !!row.request }, id, origin) : webTag) +
          '\n\n' +
          alert +
          '\n\n轮次 ' +
          cycle +
          ' · Round ' +
          cycle +
          '  |  /feedback ' +
          cycle +
          ' 给作者的说明  |  /request ' +
          cycle +
          ' 需要补证的内容' +
          (!mapped ? '  |  /resolve ' + cycle : '')
        if (alert) console.log('Review #' + issue + ' · ' + alert)
        if (!old) await api('/issues/' + issue + '/comments', { body })
        else if (old.body !== body) await update('/issues/comments/' + old.id, body)
      }
      const current =
        cycle === 1
          ? comments
          : comments.filter((c) => Date.parse(c.created_at) + 999 >= row.created)
      let result = panel ? webDecision(current, panel, owner) : decision(current, owner)
      if (
        !mapped &&
        current.some((c) => ownerCommand(c, owner) === '/resolve ' + cycle) &&
        !['withdrawn', 'declined'].includes(result)
      )
        result = 'published'
      let rights
      if (row.discovered && mapped && result === 'published') {
        const approval = current
          .filter((c) => ownerCommand(c, owner) === '/publish ' + panel?.version)
          .sort((a, b) => b.id - a.id)[0]
        rights = approval?.body
          ?.split(/\r?\n/)[1]
          ?.match(/^\/rights (https:\/\/[^\s?#]{6,350})$/)?.[1]
        if (!rights) result = 'review'
      }
      if (row.request && result === 'published') result = 'review'
      checked++
      if (result === state || (state === 'accepted' && result === 'published')) continue
      await sync('decision', {
        id,
        issue,
        revision,
        state: result,
        version: panel?.version,
        rights,
      })
      changed++
    } catch {
      failures++
      console.warn('Check access and the original marker on review issue #' + issue)
    }
  }
  if (rows.length < 100) break
}
console.log(
  'Queue ' + total + ', opened ' + opened + ', reviewed ' + checked + ', changed ' + changed,
)
if (failures) throw Error(failures + ' item(s) need attention. Other items were processed.')

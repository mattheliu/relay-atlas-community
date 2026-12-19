import { discoveryScope } from './creation.mjs'
import {
  memberKey,
  watchKey,
  clean,
  assign,
  dispatch,
  topics,
  dashboard,
  credits,
  revise,
  receipt,
  authorFields,
} from './desk.mjs'
import { discover, discoveryRead } from './discovery.mjs'
import { validateMail } from './intake.mjs'
import { makeId } from '../skills/relay-atlas-submit/scripts/records.mjs'
import {
  hash,
  ballot,
  candidates,
  snapshot,
  archiveSummary,
  publishGuard,
  voterId,
  isDevice,
} from './ballots.mjs'
export { hash }
const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
}
const json = (o, status = 200) => Response.json(o, { status, headers })
const error = (s) => json({ error: s }, s)
const limit = 12288
async function parse(req) {
  if (
    req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    +req.headers.get('content-length') > limit
  )
    throw Error()
  const reader = req.body.getReader(),
    bytes = new Uint8Array(limit)
  let n = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (n + value.length > limit) {
      await reader.cancel()
      throw Error()
    }
    bytes.set(value, n)
    n += value.length
  }
  const x = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, n)))
  if (!x || Array.isArray(x) || typeof x !== 'object') throw Error()
  return x
}
async function rate(db, req, domain = 'post') {
  const now = Date.now(),
    h = Math.floor(now / 3600000)
  const ip = req.headers.get('cf-connecting-ip') || 'unknown'
  const slot = await hash(domain + h + '|' + ip)
  const [, a, b] = await db.batch([
    db.prepare('DELETE FROM limits WHERE until_time<?').bind(now),
    ...[slot, domain + 'all' + h].map((k) =>
      db
        .prepare(
          'INSERT INTO limits VALUES(?,?,1) ON CONFLICT(slot) DO UPDATE SET hits=hits+1 RETURNING hits',
        )
        .bind(k, (h + 1) * 3600000),
    ),
  ])
  if (domain === 'desk')
    return a.results[0].hits <= (ip === 'unknown' ? 250 : 40) && b.results[0].hits <= 800
  return a.results[0].hits <= (ip === 'unknown' ? 60 : 10) && b.results[0].hits <= 120
}
export async function serve(req, db, digest, html, discoveryKey = '', models = {}) {
  try {
    const { pathname: path, origin } = new URL(req.url)
    const get = req.method === 'GET' || req.method === 'HEAD'
    if (get && Object.hasOwn(models, path)) {
      return new Response(req.method === 'HEAD' ? null : models[path], {
        headers: {
          ...headers,
          'Content-Type': 'text/html;charset=UTF-8',
          'Content-Security-Policy':
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        },
      })
    }
    if (get && path === '/api/discoveries') return json(await discoveryRead(db))
    if (get && path === '/favicon.ico') return new Response(null, { status: 204 })
    if (get && path === '/api/credits') return json(await credits(db))
    if (get && path === '/api/peers') {
      const page = await candidates(db, Number(new URL(req.url).searchParams.get('after') || 0))
      return page ? json(page) : error(400)
    }
    if (get && path === '/api/health')
      return json({
        ready: (await db.prepare('SELECT 1 AS ok FROM submissions LIMIT 1').all()).success,
      })
    if (get && ['/', '/index.html', '/api/works'].includes(path)) {
      const { results } = await db
        .prepare(
          "SELECT id,card FROM submissions WHERE state='published' AND card IS NOT NULL AND " +
            discoveryScope() +
            ' ORDER BY created DESC',
        )
        .all()
      const cards = results.map(({ id, card }) => ({ id, ...JSON.parse(card) }))
      if (path === '/api/works') return json(cards)
      const payload = JSON.stringify([...cards, ...(await discoveryRead(db))])
        .replaceAll('<', '\\u003c')
        .replaceAll('>', '\\u003e')
        .replaceAll('&', '\\u0026')
      return new Response(
        req.method === 'HEAD'
          ? null
          : html.replace(
              '<!--COMMUNITY-->',
              () => '<script type="application/json" id="community">' + payload + '</script>',
            ),
        {
          headers: {
            ...headers,
            'Content-Type': 'text/html;charset=UTF-8',
            'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
            'Content-Security-Policy':
              "default-src 'none'; img-src 'self' data: blob: https://tiles.openfreemap.org; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; font-src data:; connect-src 'self' https://tiles.openfreemap.org blob:; worker-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
          },
        },
      )
    }
    if (req.method !== 'POST') return error(404)
    if (path === '/api/discovery/v1') {
      if (!discoveryKey || req.headers.has('origin') || !req.headers.has('X-Discovery-Signature'))
        return error(403)
      try {
        return await discover(req, db, await parse(req), discoveryKey, json, error)
      } catch {
        return error(400)
      }
    }
    const sync = path === '/api/review'
    if (sync) {
      if (!digest || (await hash(req.headers.get('X-Relay-Key') || '')) !== digest)
        return error(403)
    } else if (
      ![
        '/api/submit',
        '/api/check',
        '/api/withdraw',
        '/api/ballot',
        '/api/desk',
        '/api/revise',
      ].includes(path) ||
      req.headers.get('origin') !== origin ||
      !['same-origin', null].includes(req.headers.get('sec-fetch-site'))
    )
      return error(403)
    let x
    try {
      x = await parse(req)
    } catch {
      return error(400)
    }
    if (path === '/api/desk') {
      if (x.action !== 'read' && !(await rate(db, req, 'desk'))) return error(429)
      return await dashboard(db, x, json, error)
    }
    if (path === '/api/ballot') return await ballot(req, db, x, json, error)
    if (sync) {
      if (x.action === 'dispatch') {
        if (!Number.isSafeInteger(x.after) || x.after < 0) return error(400)
        return json(await dispatch(db, x.after))
      }
      if (x.action === 'credit') {
        if (typeof x.code !== 'string' || !/^[0-9a-f-]{36}$/.test(x.code)) return error(400)
        const res = await db
          .prepare(
            "UPDATE ballots SET approved=1 WHERE target NOT LIKE 'JL-%' AND public_nick<>'' AND approved=0 AND nonce=?",
          )
          .bind(x.code)
          .run()
        return json({ changed: res.meta.changes })
      }
      if (x.action === 'catalog') return json(await archiveSummary(db))
      if (x.action === 'queue') {
        const { results } = await db
          .prepare(
            "SELECT id,payload,card,revision,peer FROM submissions WHERE state='queued' ORDER BY created LIMIT 20",
          )
          .all()
        return json(
          results.map((r) => ({ ...r, payload: JSON.parse(r.payload), card: JSON.parse(r.card) })),
        )
      }
      if (x.action === 'list') {
        const { results } = await db
          .prepare(
            "SELECT id,issue,revision,state,peer,cycle,created,request,manager_note,command_id,card IS NOT NULL AS mapped, origin_key IS NOT NULL AS discovered, origin_hash<>observed_hash AS changed FROM submissions WHERE issue IS NOT NULL AND state NOT IN ('withdrawn','declined') AND issue>? ORDER BY issue LIMIT 100",
          )
          .bind(x.after || 0)
          .all()
        return json(results)
      }
      if (
        !Number.isSafeInteger(x.issue) ||
        x.issue < 1 ||
        !/^JL-[A-F0-9]{8}$/.test(x.id) ||
        !Number.isSafeInteger(x.revision)
      )
        return error(400)
      if (x.action === 'feedback') {
        const msg = clean(x.message, 240, 3)
        if (
          !msg ||
          !Number.isSafeInteger(x.command) ||
          x.command < 1 ||
          !['request', 'feedback'].includes(x.kind)
        )
          return error(422)
        const r = await db
          .prepare(
            `UPDATE submissions SET command_id=?, revision=revision+1,
         request=CASE WHEN ?='request' THEN ? ELSE request END,
         manager_note=CASE WHEN ?='feedback' THEN ? ELSE manager_note END
         WHERE id=? AND issue=? AND revision=? AND command_id<? AND state='review'`,
          )
          .bind(x.command, x.kind, msg, x.kind, msg, x.id, x.issue, x.revision, x.command)
          .run()
        return r.meta.changes === 1 ? json({ ok: true }) : error(409)
      }
      if (x.action === 'revision') {
        const r = await db
          .prepare(
            "SELECT card,payload,peer,cycle FROM submissions WHERE id=? AND issue=? AND revision=? AND state='review'",
          )
          .bind(x.id, x.issue, x.revision)
          .first()
        return r
          ? json({ ...r, card: JSON.parse(r.card), payload: JSON.parse(r.payload) })
          : error(409)
      }
      if (x.action === 'panel') {
        const item = await db
          .prepare(
            "SELECT id FROM submissions WHERE id=? AND issue=? AND revision=? AND peer=1 AND state IN ('review','published')",
          )
          .bind(x.id, x.issue, x.revision)
          .first()
        return item ? json((await snapshot(db, x.id)).panel) : error(409)
      }
      let stmt
      if (x.action === 'link') {
        stmt = db
          .prepare(
            "UPDATE submissions SET issue=?,state='review',revision=revision+1 WHERE id=? AND state='queued' AND revision=?",
          )
          .bind(x.issue, x.id, x.revision)
      } else if (
        x.action === 'decision' &&
        ['review', 'published', 'declined', 'withdrawn'].includes(x.state)
      ) {
        const current = await db
          .prepare(
            'SELECT peer,request,origin_key,' +
              discoveryScope() +
              ' AS in_scope, origin_hash<>observed_hash AS drifted FROM submissions WHERE id=?',
          )
          .bind(x.id)
          .first()
        if (x.state === 'published' && (current?.request || !current?.in_scope || current.drifted))
          return error(409)
        if (x.state === 'published' && current?.peer) {
          if (
            current.origin_key &&
            (typeof x.rights !== 'string' ||
              !/^https:\/\/[^\s]{6,350}$/.test(x.rights) ||
              new URL(x.rights).username ||
              /[?#]/.test(x.rights))
          )
            return error(409)
          const { nonces, panel } = await snapshot(db, x.id)
          if (!panel.ready || panel.version !== x.version) return error(409)
          stmt = publishGuard(db, nonces, x)
        } else
          stmt = db
            .prepare(
              "UPDATE submissions SET state=CASE WHEN ?='published' AND card IS NULL THEN 'accepted' ELSE ? END,revision=revision+1 WHERE id=? AND issue=? AND revision=? AND state NOT IN ('withdrawn','declined','queued')",
            )
            .bind(x.state, x.state, x.id, x.issue, x.revision)
      } else return error(400)
      const result = await stmt.run()
      if (
        result.meta.changes === 1 &&
        ['declined', 'withdrawn'].includes(x.state) &&
        x.action === 'decision'
      )
        await db.prepare('DELETE FROM ballots WHERE target=?').bind(x.id).run()
      return result.meta.changes === 1 ? json({ ok: true }) : error(409)
    }
    if (typeof x.key !== 'string' || !/^[a-f0-9]{64}$/.test(x.key)) return error(400)
    const key = await hash(x.key)
    const row = await db
      .prepare('SELECT ' + authorFields + ' FROM submissions WHERE receipt=?')
      .bind(key)
      .first()
    if (path === '/api/revise') return await revise(db, x, row, key, json, error)
    if (path === '/api/check') return row ? json(await receipt(db, row)) : error(404)
    if (path === '/api/withdraw') {
      if (!row) return error(404)
      await db
        .prepare(
          "UPDATE submissions SET state='withdrawn',payload='{}',card=NULL,proposer=NULL,maker=NULL,watching=NULL,manager_note='',request='',revision=revision+1 WHERE receipt=?",
        )
        .bind(key)
        .run()
      await db.prepare('DELETE FROM ballots WHERE target=?').bind(row.id).run()
      await db.prepare('DELETE FROM assignments WHERE target=?').bind(row.id).run()
      return json({ id: row.id, state: 'withdrawn', onMap: false })
    }
    if (row) return json(await receipt(db, row))
    let mail
    try {
      mail = validateMail(x)
    } catch {
      return error(422)
    }
    if (!(await rate(db, req))) return error(429)
    const id = makeId()
    const peer = x.peer === true
    if (peer && (!mail.card || !isDevice(x.device))) return error(422)
    const proposer = peer ? await voterId(id, x.device) : null
    const maker = isDevice(x.device) ? await memberKey(x.device) : null
    const watching = maker && x.watch === true ? await watchKey(x.device) : null
    await db
      .prepare(
        'INSERT INTO submissions(id,receipt,created,payload,card,peer,proposer,maker,watching,topic) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(receipt) DO NOTHING',
      )
      .bind(
        id,
        key,
        Date.now(),
        JSON.stringify(mail.payload),
        mail.card ? JSON.stringify(mail.card) : null,
        +peer,
        proposer,
        maker,
        watching,
        peer && topics.includes(x.topic) ? x.topic : '',
      )
      .run()
    const saved = await db
      .prepare('SELECT ' + authorFields + ' FROM submissions WHERE receipt=?')
      .bind(key)
      .first()
    if (saved.peer) await assign(db, saved.id)
    return json(await receipt(db, saved), 201)
  } catch {
    return error(503)
  }
}

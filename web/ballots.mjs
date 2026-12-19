import { discoveryScope } from './creation.mjs'
import { memberKey, adviceTypes, clean } from './desk.mjs'
import works from '../data/works.json' with { type: 'json' }
import { remoteIssue } from '../skills/relay-atlas-submit/scripts/packet.mjs'

const catalog = new Set(works.map((w) => w.id))
const invited =
  "request='' AND peer=1 AND card IS NOT NULL AND state IN ('queued','review')" +
  ' AND ' +
  discoveryScope()
const enrolled = 'SELECT id FROM submissions WHERE cycle=? AND ' + invited
const nonceList =
  'SELECT group_concat(nonce) FROM (SELECT nonce FROM ballots WHERE target=? ORDER BY voter)'
export const isDevice = (k) => typeof k === 'string' && /^[a-f0-9]{64}$/.test(k)
export async function hash(s) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')
}
export const voterId = (target, key) => hash('peer-v1|' + target + '|' + key)
export const quota = (yes, no, local) => yes + no >= 3 && local >= 2 && yes * 3 >= 2 * (yes + no)
const asPreview = (r) => {
  const { name, place, url, discovered, en, placeEn } = JSON.parse(r.card)
  return { id: r.id, name, place, url, ...(discovered ? { discovered: true, en, placeEn } : {}) }
}
export async function candidates(db, after) {
  if (!Number.isSafeInteger(after) || after < 0) return null
  const { results } = await db
    .prepare(
      'SELECT id,card FROM submissions WHERE ' +
        invited +
        ' ORDER BY created DESC,id LIMIT 31 OFFSET ?',
    )
    .bind(after)
    .all()
  return { items: results.slice(0, 30).map(asPreview), more: results.length > 30 }
}
async function throttle(req, db, target) {
  const now = Date.now(),
    h = Math.floor(now / 3600000),
    ip = req.headers.get('cf-connecting-ip')
  const slot = await hash('web|' + h + '|' + (ip || 'shared'))
  const [, a, b, c] = await db.batch([
    db.prepare('DELETE FROM limits WHERE until_time<?').bind(now),
    ...[slot, slot + '|' + target, 'web-all' + h].map((k) =>
      db
        .prepare(
          'INSERT INTO limits VALUES(?,?,1) ON CONFLICT(slot) DO UPDATE SET hits=hits+1 RETURNING hits',
        )
        .bind(k, (h + 1) * 3600000),
    ),
  ])
  return (
    a.results[0].hits <= (ip ? 60 : 500) &&
    b.results[0].hits <= (ip ? 12 : 120) &&
    c.results[0].hits <= 1500
  )
}
export async function ballot(req, db, x, json, error) {
  const { id, key, action } = x
  if (
    !isDevice(key) ||
    typeof id !== 'string' ||
    (!catalog.has(id) && !/^JL-[A-F0-9]{8}$/.test(id))
  )
    return error(400)
  const voter = await voterId(id, key)
  const archive = catalog.has(id)
  const row = archive
    ? null
    : await db
        .prepare('SELECT id,card,cycle,proposer,maker FROM submissions WHERE id=? AND ' + invited)
        .bind(id)
        .first()
  if (!archive && !row) return error(404)
  const member = await memberKey(key)
  const blocked = row?.proposer === voter || row?.maker === member
  const cycle = row?.cycle || 1
  if (action !== 'read' && (x.cycle ?? 1) !== cycle) return error(409)
  if (action === 'vote') {
    if (blocked) return error(403)
    if (
      !['yes', 'no'].includes(x.choice) ||
      typeof x.familiar !== 'boolean' ||
      x.independent !== true ||
      typeof x.reason !== 'string' ||
      x.trap
    )
      return error(422)
    const reason = x.reason.trim()
    if (reason.length < 6 || reason.length > 240 || /[<>\u0000-\u001f\u007f]/.test(reason))
      return error(422)
    try {
      remoteIssue({ id: 'JL-00000000', subject: 'Review', note: reason })
    } catch {
      return error(422)
    }
    if (!(await throttle(req, db, id))) return error(429)
    const nick = x.credit === true ? clean(x.nick, 22) : ''
    if (x.credit === true && (!nick || !/^[-\p{L}\p{M}\p{N} _·.]+$/u.test(nick))) return error(422)
    const advice = !archive && adviceTypes.includes(x.advice) ? x.advice : ''
    const ok = await db
      .prepare(
        'INSERT INTO ballots(target,voter,choice,familiar,reason,changed,nonce,member,public_nick,advice) SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?=1 OR ? IN (' +
          enrolled +
          ') ON CONFLICT(target,voter) DO UPDATE SET choice=excluded.choice,familiar=excluded.familiar,reason=excluded.reason,changed=excluded.changed,nonce=excluded.nonce,approved=0,member=excluded.member,public_nick=excluded.public_nick,advice=excluded.advice',
      )
      .bind(
        id,
        voter,
        x.choice,
        +x.familiar,
        reason,
        Date.now(),
        crypto.randomUUID(),
        member,
        nick,
        advice,
        +archive,
        id,
        cycle,
      )
      .run()
    if (ok.meta.changes !== 1) return error(409)
  } else if (action === 'undo') {
    await db
      .prepare(
        'DELETE FROM ballots WHERE target=? AND voter=? AND (?=1 OR ? IN (' + enrolled + '))',
      )
      .bind(id, voter, +archive, id, cycle)
      .run()
  } else if (action !== 'read') return error(400)
  const mine = await db
    .prepare(
      'SELECT choice,familiar,reason,public_nick AS nick,advice FROM ballots WHERE target=? AND voter=?',
    )
    .bind(id, voter)
    .first()
  const count = await db
    .prepare(
      "SELECT COUNT(*) AS total,COUNT(CASE WHEN choice='yes' THEN 1 END) AS yes,coalesce(SUM(familiar),0) AS familiar FROM ballots WHERE target=?",
    )
    .bind(id)
    .first()
  return json({
    card: row ? asPreview(row) : null,
    cycle,
    blocked: !!blocked,
    mine: mine || null,
    total: count.total,
    ...(mine ? { yes: count.yes, no: count.total - count.yes, familiar: count.familiar } : {}),
  })
}
// The review snapshot changes on every edit. Re-check it in the same SQL statement as release.
export async function snapshot(db, id) {
  const { results } = await db
    .prepare(
      'SELECT choice,familiar,reason,nonce,public_nick AS nick,advice FROM ballots WHERE target=? ORDER BY voter',
    )
    .bind(id)
    .all()
  const yes = results.filter((v) => v.choice === 'yes').length,
    no = results.length - yes,
    local = results.filter((v) => v.familiar).length
  const nonces = results.map((v) => v.nonce).join(',')
  const version = (await hash(id + '|' + nonces)).slice(0, 12)
  const reviews = results.slice(0, 60).map(({ choice, familiar, reason, nick, advice }) => ({
    choice,
    familiar,
    reason,
    nick,
    advice,
  }))
  return { nonces, panel: { version, yes, no, local, ready: quota(yes, no, local), reviews } }
}
export async function archiveSummary(db) {
  const { results } = await db
    .prepare(
      "SELECT target,choice,familiar,reason,public_nick AS nick,CASE WHEN public_nick<>'' AND approved=0 THEN nonce ELSE '' END AS creditCode FROM ballots WHERE target NOT LIKE 'JL-%' ORDER BY changed DESC LIMIT 60",
    )
    .all()
  return results.filter((r) => catalog.has(r.target))
}
export function publishGuard(db, nonces, x) {
  return db
    .prepare(
      "UPDATE submissions SET state='published',revision=revision+1,index_rights=CASE WHEN origin_key IS NOT NULL THEN ? ELSE NULL END WHERE id=? AND issue=? AND revision=? AND state='review' AND request='' AND peer=1 AND card IS NOT NULL AND (" +
        nonceList +
        ')=?',
    )
    .bind(x.rights || null, x.id, x.issue, x.revision, x.id, nonces)
}

import { discoveryScope } from './creation.mjs'
import { remoteIssue } from '../skills/relay-atlas-submit/scripts/packet.mjs'
import works from '../data/works.json' with { type: 'json' }
import { validateMail } from './intake.mjs'
import { hash, voterId, quota, isDevice } from './ballots.mjs'

const hour = 3600000
export const memberKey = (key) => hash('volunteer-v1|' + key)
export const watchKey = (key) => hash('author-v1|' + key)
export const topics = ['campus', 'street', 'heritage', 'transit', 'fiction']
export const adviceTypes = ['location', 'date', 'source', 'credit', 'link']
export const active =
  "s.peer=1 AND s.card IS NOT NULL AND s.state IN ('queued','review') AND s.request=''" +
  ' AND ' +
  discoveryScope('s')
const counts = `SELECT s.id,s.created,s.cycle,s.card,s.topic,s.maker,
 count(b.target) AS n,coalesce(sum(b.choice='yes'),0) AS y,coalesce(sum(b.familiar),0) AS fam
 FROM submissions s LEFT JOIN ballots b ON b.target=s.id WHERE ${active}`
const ready = (r) => quota(r.y, r.n - r.y, r.fam)
function phase(r) {
  const age = (Date.now() - r.created) / hour
  return ready(r) ? 'ready' : age >= 72 ? 'late' : age >= 24 && !r.n ? 'quiet' : 'open'
}
export function clean(val, max, min = 1) {
  if (
    typeof val !== 'string' ||
    val.trim().length < min ||
    val.length > max ||
    /[<>\u0000-\u001f\u007f]/.test(val)
  )
    return ''
  try {
    remoteIssue({ id: 'JL-00000000', subject: 'Review', note: val.trim() })
  } catch {
    return ''
  }
  return val.trim()
}
const byId = new Map(works.map((w) => [w.id, w]))
const tags = {
  campus: '校园 大学 高校 学院 中学 学校 campus university school college',
  street: '街道 街巷 城市 街区 street city',
  heritage: '古建 历史 文物 heritage history',
  transit: '交通 车站 地铁 铁路 transit rail station',
  fiction: '想象 虚构 艺术 fiction art',
}
const summary = (r) => {
  const { name, place } = JSON.parse(r.card)
  return { id: r.id, name, place, cycle: r.cycle, phase: phase(r), need: Math.max(0, 2 - r.fam) }
}
// One atomic INSERT per work. Current votes and declines occupy no new slots.
// Never match against a private author note, precise coordinates or reviewer text.
async function allocate(db, r) {
  if (ready(r)) return
  const { name, place } = JSON.parse(r.card)
  const terms = (name + ' ' + place + ' ' + (tags[r.topic] || '')).normalize('NFKC').toLowerCase()
  const slots =
    Date.now() - r.created >= 72 * hour ? 8 : Date.now() - r.created >= 24 * hour ? 5 : 3
  await db
    .prepare(
      `INSERT OR IGNORE INTO assignments(target,member,cycle,assigned)
 SELECT ?,v.member,?,? FROM volunteers v
 WHERE v.member<>coalesce(?, '') AND EXISTS (SELECT 1 FROM submissions s WHERE s.id=? AND s.cycle=? AND ${active})
 AND NOT EXISTS(SELECT 1 FROM assignments a WHERE a.target=? AND a.member=v.member)
 AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.target=? AND b.member=v.member)
 AND EXISTS(SELECT 1 FROM json_each(v.topics) k WHERE instr(?, k.value)>0)
 AND (SELECT count(*) FROM assignments a JOIN submissions s ON a.target=s.id
  WHERE a.member=v.member AND a.skipped=0 AND ${active}
  AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.target=a.target AND b.member=a.member)) < 5
 ORDER BY (SELECT count(*) FROM assignments a WHERE a.member=v.member AND a.skipped=0),
  v.joined,v.member
 LIMIT max(0,?-(SELECT count(*) FROM ballots WHERE target=?)-(SELECT count(*) FROM assignments a WHERE a.target=? AND a.skipped=0
 AND NOT EXISTS(SELECT 1 FROM ballots b WHERE b.target=a.target AND b.member=a.member)))`,
    )
    .bind(r.id, r.cycle, Date.now(), r.maker, r.id, r.cycle, r.id, r.id, terms, slots, r.id, r.id)
    .run()
}
export async function assign(db, id) {
  const row = await db
    .prepare(counts + ' AND s.id=? GROUP BY s.id')
    .bind(id)
    .first()
  if (row) await allocate(db, row)
}
export async function dispatch(db, after = 0, limit = 25) {
  const { results } = await db
    .prepare(counts + ' GROUP BY s.id ORDER BY s.created,s.id LIMIT ? OFFSET ?')
    .bind(limit, after)
    .all()
  for (const row of results) await allocate(db, row)
  return results.map((r) => ({ id: r.id, phase: phase(r) }))
}
export async function dashboard(db, x, json, error) {
  if (!isDevice(x.key)) return error(400)
  const member = await memberKey(x.key),
    watching = await watchKey(x.key)
  const id = x.id
  if (x.action === 'join') {
    if (!Array.isArray(x.topics) || !x.topics.length || x.topics.length > 8) return error(422)
    const keys = [...new Set(x.topics.map((t) => clean(t, 32, 2).normalize('NFKC').toLowerCase()))]
    if (keys.some((k) => !k || !/^[\p{L}\p{N} .'-]+$/u.test(k))) return error(422)
    await db.batch([
      db
        .prepare(
          'INSERT INTO volunteers(member,topics,joined) VALUES (?,?,?) ON CONFLICT(member) DO UPDATE SET topics=excluded.topics',
        )
        .bind(member, JSON.stringify(keys), Date.now()),
      db.prepare('DELETE FROM assignments WHERE member=? AND skipped=0').bind(member),
    ])
    await dispatch(db)
  } else if (x.action === 'leave') {
    await db.batch([
      db.prepare('DELETE FROM volunteers WHERE member=?').bind(member),
      db.prepare('DELETE FROM assignments WHERE member=?').bind(member),
    ])
    await dispatch(db)
  } else if (x.action === 'skip') {
    if (typeof id !== 'string' || !Number.isInteger(x.cycle)) return error(400)
    await db
      .prepare('UPDATE assignments SET skipped=1 WHERE target=? AND member=? AND cycle=?')
      .bind(id, member, x.cycle)
      .run()
    await assign(db, id)
  } else if (x.action === 'hide') {
    if (typeof id !== 'string') return error(400)
    await db
      .prepare("UPDATE ballots SET public_nick='' WHERE voter=? AND target=?")
      .bind(await voterId(id, x.key), id)
      .run()
  } else if (x.action === 'unwatch') {
    if (typeof id !== 'string') return error(400)
    await db
      .prepare('UPDATE submissions SET watching=NULL WHERE id=? AND watching=?')
      .bind(id, watching)
      .run()
  } else if (x.action !== 'read') return error(400)
  const [pref, jobs, history, notices] = await db.batch([
    db.prepare('SELECT topics FROM volunteers WHERE member=?').bind(member),
    db
      .prepare(
        counts +
          ` AND s.id IN(SELECT target FROM assignments WHERE member=? AND skipped=0 AND cycle=s.cycle)
  AND NOT EXISTS(SELECT 1 FROM ballots v WHERE v.target=s.id AND v.member=?) GROUP BY s.id ORDER BY s.created`,
      )
      .bind(member, member),
    db
      .prepare(
        `SELECT b.target AS id,b.public_nick AS nick,b.approved,s.card,s.state,s.request FROM ballots b LEFT JOIN submissions s ON s.id=b.target WHERE b.member=? AND (s.id IS NULL OR s.state IN ('queued','review','published')) ORDER BY b.public_nick='' ASC,b.changed DESC`,
      )
      .bind(member),
    db
      .prepare(
        `SELECT s.id,s.state,s.cycle,s.revision,s.request,s.manager_note,s.created,s.peer,count(b.target) AS n,
 coalesce(sum(b.choice='yes'),0) AS y,coalesce(sum(b.familiar),0) AS fam,coalesce(max(b.changed),0) AS last_vote
 FROM submissions s LEFT JOIN ballots b ON b.target=s.id
 WHERE s.watching=? AND s.state!='withdrawn' GROUP BY s.id ORDER BY s.created DESC LIMIT 50`,
      )
      .bind(watching),
  ])
  return json({
    topics: JSON.parse(pref.results[0]?.topics || '[]'),
    jobs: jobs.results.filter((r) => !ready(r)).map(summary),
    history: history.results.map((r) => ({
      id: r.id,
      nick: r.nick,
      name: r.card ? JSON.parse(r.card).name : byId.get(r.id)?.name,
      state: r.request ? 'paused' : r.state || 'catalog',
      credited: !!r.nick && (r.state === 'published' || !!r.approved),
    })),
    notices: notices.results.map((r) => ({
      id: r.id,
      state: r.state,
      revision: r.revision,
      cycle: r.cycle,
      request: !!r.request,
      note: !!r.manager_note,
      notice: r.peer && !r.request && ['queued', 'review'].includes(r.state) ? phase(r) : '',
      votes: r.n,
    })),
  })
}
export async function credits(db) {
  const { results } = await db
    .prepare(
      `SELECT b.target AS id,b.public_nick AS nick FROM ballots b LEFT JOIN submissions s ON s.id=b.target
 WHERE ((s.state='published' AND s.peer=1) OR (b.approved=1 AND s.id IS NULL)) AND b.public_nick<>'' ORDER BY b.public_nick,b.target`,
    )
    .all()
  return results
}
export const authorFields =
  'id,state,revision,cycle,peer,request,manager_note,card,created,watching'
export async function receipt(db, r) {
  const basic = { id: r.id, state: r.state, onMap: r.state === 'published' }
  const terminal = ['withdrawn', 'declined', 'accepted', 'published'].includes(r.state)
  const extra = {
    peer: !!r.peer,
    cycle: r.cycle,
    revision: r.revision,
    message: r.manager_note,
    request: r.request,
    watching: !!r.watching,
  }
  if (terminal) return { ...basic, ...extra, request: '' }
  const card = r.card ? JSON.parse(r.card) : null
  if (!r.peer) return { ...basic, ...extra, card }
  const { results } = await db
    .prepare('SELECT familiar,choice,advice FROM ballots WHERE target=?')
    .bind(r.id)
    .all()
  const y = results.filter((b) => b.choice === 'yes').length
  return {
    ...basic,
    ...extra,
    card,
    phase: phase({
      y,
      n: results.length,
      created: r.created,
      fam: results.filter((b) => b.familiar).length,
    }),
    advice: [...new Set(results.map((v) => v.advice).filter(Boolean))],
    total: results.length,
  }
}
export async function revise(db, x, r, key, json, error) {
  if (!r) return error(404)
  if (!['queued', 'review'].includes(r.state) || r.revision !== x.revision || !isDevice(x.device))
    return error(409)
  if (x.action === 'watch') {
    await db
      .prepare('UPDATE submissions SET watching=? WHERE receipt=? AND revision=?')
      .bind(await watchKey(x.device), key, r.revision)
      .run()
  } else {
    const start = x.action === 'open'
    if (!start && x.action !== 'reply') return error(400)
    if (start && (r.peer || !r.card || x.consent !== true)) return error(422)
    if (!start && !r.request) return error(409)
    const supplement = start ? '' : clean(x.note, 400, 6)
    if (!start && !supplement) return error(422)
    const prev = await db
      .prepare('SELECT payload,maker,proposer FROM submissions WHERE receipt=? AND revision=?')
      .bind(key, r.revision)
      .first()
    if (!prev) return error(409)
    const payload = JSON.parse(prev.payload)
    let card = r.card ? JSON.parse(r.card) : null
    if (!start) {
      payload.supplement = supplement
      if (x.url && card) {
        try {
          const entry = { ...payload, source: x.url }
          card = validateMail({
            submit: true,
            entry,
            point: card,
            place: card.place,
            consent: true,
          }).card
          if ((r.peer || card.url !== payload.source) && !x.consent) return error(422)
          payload.source = card.url
        } catch {
          return error(422)
        }
      }
    }
    const peer = start || !!r.peer
    const guard = crypto.randomUUID()
    const [update] = await db.batch([
      db
        .prepare(
          `UPDATE submissions SET cycle=cycle+1,revision=revision+1,payload=?,card=?,peer=?,maker=?,proposer=?,request='',created=?,revision_guard=? WHERE receipt=? AND revision=? AND state IN ('queued','review') RETURNING id`,
        )
        .bind(
          JSON.stringify(payload),
          card ? JSON.stringify(card) : null,
          +peer,
          prev.maker || (await memberKey(x.device)),
          prev.proposer || (await voterId(r.id, x.device)),
          Date.now(),
          guard,
          key,
          r.revision,
        ),
      ...['ballots', 'assignments'].map((t) =>
        db
          .prepare(
            'DELETE FROM ' +
              t +
              ' WHERE target=? AND EXISTS (SELECT 1 FROM submissions WHERE id=? AND revision=? AND cycle=? AND revision_guard=?)',
          )
          .bind(r.id, r.id, r.revision + 1, r.cycle + 1, guard),
      ),
    ])
    if (!update.results.length) return error(409)
    if (peer) await assign(db, r.id)
  }
  return json(
    await receipt(
      db,
      await db
        .prepare('SELECT ' + authorFields + ' FROM submissions WHERE receipt=?')
        .bind(key)
        .first(),
    ),
  )
}

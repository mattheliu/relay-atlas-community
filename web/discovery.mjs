import { hash } from './ballots.mjs'
import { assign, active } from './desk.mjs'
import showcase from '../data/discovery.json' with { type: 'json' }
import works from '../data/works.json' with { type: 'json' }

// The producer can propose private source records only. It cannot supply public fields,
// asset paths, consent, review IDs, votes, states, timestamps or owner decisions.
const registered = new Map(showcase.map((entry) => [entry.url, entry]))
const legacy = new Set(
  works
    .flatMap((w) => [w.url, w.live, ...(w.links || []).map((k) => k[1])])
    .filter(Boolean)
    .map((u) => u.toLowerCase().replace(/\/$/, '')),
)
const hex = /^[a-f0-9]{64}$/
const fromHex = (t) => Uint8Array.from(t.match(/../g), (s) => parseInt(s, 16))
const signedPath = 'POST /api/discovery/v1\n'
async function verified(x, signature, key) {
  if (
    !/^[0-9a-f]{128}$/.test(signature || '') ||
    !hex.test(key || '') ||
    !Number.isSafeInteger(x.at) ||
    Math.abs(Date.now() - x.at) > 180000
  )
    return false
  const pub = await crypto.subtle.importKey('raw', fromHex(key), 'Ed25519', false, ['verify'])
  return crypto.subtle.verify(
    'Ed25519',
    pub,
    fromHex(signature),
    new TextEncoder().encode(signedPath + JSON.stringify(x)),
  )
}
function valid(r) {
  if (
    !r ||
    Object.keys(r).sort().join() !== 'category,fingerprint,key,title,url' ||
    !['geometry', 'work'].includes(r.category) ||
    ![r.key, r.fingerprint].every((k) => typeof k === 'string' && hex.test(k))
  )
    return false
  if (
    typeof r.title !== 'string' ||
    !r.title.trim() ||
    r.title.length > 150 ||
    /[<>@\x00-\x1f\u202a-\u202e]/.test(r.title)
  )
    return false
  if (
    typeof r.url !== 'string' ||
    r.url.length > 380 ||
    !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\/[^\\\s<>#@]*$/i.test(r.url)
  )
    return false
  try {
    const u = new URL(r.url)
    if (/\.(local|internal|onion|test|lan|invalid|localhost)$/.test(u.hostname)) return false
    if (!registered.has(r.url) && u.search && !/^(\?id=[a-f0-9]{32})$/.test(u.search)) return false
    return true
  } catch {
    return false
  }
}
export async function discoveryRead(db) {
  const { results } = await db
    .prepare(
      'SELECT s.id,s.card FROM submissions s WHERE s.origin_key IS NOT NULL AND ' +
        active +
        ' ORDER BY s.created DESC,s.id',
    )
    .all()
  return results.map((r) => {
    const card = JSON.parse(r.card)
    // Only project launch metadata from the reviewed registry. The immutable
    // source URL identifies the submission. Do not alter its stored ballot snapshot.
    const ref = registered.get(card.url)
    if (ref && !ref.sourceHash && card.discovered && ref.author === card.author && ref.cityId === card.cityId) {
      card.live = ref.live
      card.checked = ref.checked
      card.testNote = ref.testNote
      card.testNoteEn = ref.testNoteEn
    }
    return { id: r.id, ...card, pending: true }
  })
}
async function one(db, r, stamp) {
  const record = registered.get(r.url)
  // Only a reviewed revision may acquire its first public card. The hash is
  // registration metadata, never part of the card, ballot or assignment.
  const { sourceHash, ...fields } = record || {}
  const pin = record && (!sourceHash || sourceHash === r.fingerprint) ? fields : null
  const name = pin?.name || r.title
  const source = r.url.toLowerCase().replace(/\/$/, '')
  const ref = r.key.slice(0, 12)
  if (legacy.has(source)) return { ref, action: 'existing' }
  const id = 'JL-' + (await hash('discovery-1:' + r.key)).slice(0, 8).toUpperCase()
  const payload = JSON.stringify({
    origin: 'discovery',
    category: r.category,
    subject: name,
    source: r.url,
    permission: 'unconfirmed',
    note: '系统索引。非作者自投，未取得作者同意。不得转载。以原网页为准。',
  })
  const card = pin ? JSON.stringify({ ...pin, discovered: true }) : null
  const receipt = 'discovery:' + r.key
  // No bearer receipt exists. A collision never binds another submission to this source.
  const inserted = await db
    .prepare(
      "INSERT OR IGNORE INTO submissions(id,receipt,created,payload,card,peer,topic,origin_key,origin_url,origin_hash,observed_hash,origin_stamp) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM submissions WHERE origin_key IS NULL AND card IS NOT NULL AND lower(rtrim(json_extract(card,'$.url'),'/'))=?)",
    )
    .bind(
      id,
      receipt,
      Date.now(),
      payload,
      card,
      Number(!!pin),
      pin?.topic || '',
      r.key,
      source,
      r.fingerprint,
      r.fingerprint,
      stamp,
      source,
    )
    .run()
  const get = () =>
    db
      .prepare(
        'SELECT id,state,request,peer,origin_hash,observed_hash,origin_stamp,cycle,issue FROM submissions WHERE origin_key=? AND origin_url=?',
      )
      .bind(r.key, source)
      .first()
  let row = await get()
  if (!row) {
    const other = await db
      .prepare(
        "SELECT id FROM submissions WHERE origin_url=? OR (origin_key IS NULL AND card IS NOT NULL AND lower(rtrim(json_extract(card,'$.url'),'/'))=?)",
      )
      .bind(source, source)
      .first()
    return { ref, action: other ? 'existing' : 'collision' }
  }
  const open = ['queued', 'review'].includes(row.state) && !row.request
  let action = inserted.meta.changes ? 'created' : 'unchanged'
  if (open && row.origin_stamp < stamp) {
    // Changing the incoming hash flags a discrepancy. Never edit a reviewed card or vote.
    if (row.observed_hash !== r.fingerprint) {
      await db
        .prepare(
          "UPDATE submissions SET observed_hash=?,origin_stamp=? WHERE id=? AND origin_stamp<? AND state IN ('queued','review') AND request=''",
        )
        .bind(r.fingerprint, stamp, row.id, stamp)
        .run()
      action = 'changed'
    }
    // A registry entry can promote a private record in place. Preserve its issue ID.
    // A paused, voted, rejected, resolved, withdrawn or published item cannot be promoted here.
    if (pin && !row.peer) {
      const updated = await db
        .prepare(
          "UPDATE submissions SET card=?,topic=?,peer=1,origin_hash=?,observed_hash=?,origin_stamp=?,cycle=cycle+1,created=?,revision=revision+1 WHERE id=? AND origin_url=? AND peer=0 AND card IS NULL AND state IN ('queued','review') AND request='' AND command_id=0 AND origin_stamp<=? AND NOT EXISTS (SELECT 1 FROM ballots WHERE target=?) AND NOT EXISTS (SELECT 1 FROM submissions AS author WHERE author.origin_key IS NULL AND author.card IS NOT NULL AND lower(rtrim(json_extract(author.card,'$.url'),'/'))=?)",
        )
        .bind(
          card,
          pin.topic,
          r.fingerprint,
          r.fingerprint,
          stamp,
          Date.now(),
          row.id,
          source,
          stamp,
          row.id,
          source,
        )
        .run()
      if (updated.meta.changes) action = 'promoted'
    }
    row = await get()
  }
  if (open && row.peer && ['created', 'promoted'].includes(action)) await assign(db, row.id)
  const counts = await db
    .prepare(
      'SELECT count(*) AS assigned FROM assignments WHERE target=? AND cycle=? AND skipped=0',
    )
    .bind(row.id, row.cycle)
    .first()
  return {
    ref,
    id: row.id,
    state: row.state,
    paused: !!row.request,
    publicReview: !!row.peer,
    linked: !!row.issue,
    changed: row.observed_hash !== row.origin_hash,
    action,
    assigned: counts.assigned,
  }
}
export async function discover(req, db, x, pubkey, json, error) {
  if (!(await verified(x, req.headers.get('X-Discovery-Signature'), pubkey))) return error(403)
  if (!Array.isArray(x.rows) || !x.rows.length || x.rows.length > 6 || !x.rows.every(valid))
    return error(422)
  const results = []
  for (const r of x.rows) results.push(await one(db, r, x.at))
  return json({ results })
}

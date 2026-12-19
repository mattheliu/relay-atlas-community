import { isReference } from './creation.mjs'
import { packet, remoteIssue } from '../skills/relay-atlas-submit/scripts/packet.mjs'
const trimmed = (v, max) => {
  if (
    typeof v !== 'string' ||
    v.length > max ||
    /[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)
  )
    throw Error()
  return v.trim()
}
export function validateMail(value) {
  if (value.trap || value.submit !== true) throw Error()
  const entry = packet({ ...value.entry, id: 'JL-00000000' })
  // Use the same private-field warnings as the offline Skill. Never follow submitted URLs.
  remoteIssue(entry)
  const { lat, lon } = value.point || {}
  const point =
    Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
      ? { lat: +lat.toFixed(4), lon: +lon.toFixed(4) }
      : null
  let card = null
  if (value.consent === true) {
    if (isReference(entry.source)) throw Error('Reference only')
    if (!point || entry.credit === '先不公开') throw Error()
    const name = trimmed(entry.subject, 52),
      place = trimmed(value.place, 42)
    const url = new URL(entry.source)
    if (
      !place ||
      !name ||
      url.protocol !== 'https:' ||
      !url.hostname.includes('.') ||
      url.port ||
      url.hash.length > 100 ||
      url.username ||
      url.password ||
      /[<>\\]/.test(entry.source)
    )
      throw Error()
    if (
      /(?:^|[?&])(sig|auth|key|code|ticket|access_token|token|password|x-amz-signature)=/i.test(
        url.search,
      )
    )
      throw Error()
    if (
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname) ||
      /\.(local|internal|localhost|lan|test|invalid|onion)$/i.test(url.hostname)
    )
      throw Error()
    const author = trimmed(entry.nick, 24)
    remoteIssue({ ...entry, subject: place })
    // A complete allowlist. The review text, raw ticket, role, trace and reviewers stay private.
    card = { name, place, author, url: entry.source, ...point }
  }
  delete entry.id
  return { payload: { ...entry, point }, card }
}

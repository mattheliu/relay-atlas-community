import catalog from '../data/discovery.json' with { type: 'json' }
import references from '../data/references.json' with { type: 'json' }

// Match the underlying item, including links shared with tracking or viewing options.
function referenceKey(raw) {
  if (!raw) return null
  try {
    const u = new URL(raw)
    const host = u.hostname.toLowerCase().replace(/^www[.]/, '')
    const path = u.pathname.replace(/\/+$/, '')
    if (host === 'arcgis.com') {
      const id = u.searchParams.get('id') || u.searchParams.get('webscene')
      if (/^[a-f0-9]{32}$/i.test(id)) return 'arcgis:' + id.toLowerCase()
    }
    if (host === 'sketchfab.com' || host === 'api.sketchfab.com') {
      const uid = path.match(/(?:-|\/)([a-f0-9]{32})(?:\/embed)?$/i)
      if (uid) return 'sketchfab:' + uid[1].toLowerCase()
    }
    if (host === 'github.com') return host + path.toLowerCase().replace(/[.]git$/, '')
    return host + path
  } catch {
    return null
  }
}
const referenceOnly = new Set(
  references.flatMap((r) => [r.url, r.metadataURL]).map(referenceKey).filter(Boolean),
)
export const isReference = (url) => referenceOnly.has(referenceKey(url))
export function isGenerated(r) {
  return (
    !!r &&
    ['generated-scene', 'generated-model'].includes(r.creation) &&
    ['project', 'repository', 'viewer'].includes(r.medium) &&
    typeof r.model === 'string' &&
    r.model.trim().length > 1 &&
    !/^(AI|unknown|未知|其他)$/i.test(r.model.trim()) &&
    /^https:\/\/[^\s@?#]+$/.test(r.modelSource) &&
    /^[0-9a-f]{64}$/.test(r.sourceHash) &&
    !r.assembly &&
    !isReference(r.url) &&
    !isReference(r.live)
  )
}
export const registered = new Map(catalog.filter(isGenerated).map((r) => [r.url, r]))

// Read and assign only the reviewed source/version pair. Past cards and ballots remain intact.
// The strings come from the reviewed build, never from request data.
const quote = (value) => "'" + value.replaceAll("'", "''") + "'"
const versions =
  Array.from(registered.values(), (r) =>
    quote(r.url.toLowerCase().replace(/\/$/, '') + '|' + r.sourceHash),
  ).join(',') || 'NULL'

export function discoveryScope(alias = '') {
  const prefix = alias ? alias + '.' : ''
  return (
    '(' +
    prefix +
    'origin_key IS NULL OR (' +
    prefix +
    "origin_url || '|' || " +
    prefix +
    'origin_hash) IN (' +
    versions +
    '))'
  )
}

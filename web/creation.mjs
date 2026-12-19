import catalog from '../data/discovery.json' with { type: 'json' }
import references from '../data/references.json' with { type: 'json' }

const referenceOnly = new Set(references.flatMap((r) => [r.url, r.metadataURL]).filter(Boolean))
export const isReference = (url) =>
  referenceOnly.has(url) || referenceOnly.has(String(url).split('#')[0])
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
    !referenceOnly.has(r.url) &&
    !referenceOnly.has(r.live)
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

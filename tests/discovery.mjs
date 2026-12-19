import { fixture } from './queue.mjs'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import catalog from '../data/discovery.json' with { type: 'json' }
export { catalog }
const sha = (s) => createHash('sha256').update(s).digest('hex')
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
export const make = (url, title = 'Unpinned work') => ({
  key: sha('local/' + url),
  fingerprint: catalog.find((c) => c.url === url)?.sourceHash || sha('snapshot/' + url),
  title,
  url,
  category: 'work',
})
export const signed = async (handle, rows, at = Date.now(), bad = false) => {
  const body = JSON.stringify({ at, rows })
  const signature = sign(null, Buffer.from('POST /api/discovery/v1\n' + body), privateKey).toString(
    'hex',
  )
  const response = await handle(
    new Request('https://site.test/api/discovery/v1', {
      method: 'POST',
      body,
      headers: {
        'content-type': 'application/json',
        'X-Discovery-Signature': bad ? '0'.repeat(128) : signature,
      },
    }),
  )
  return { status: response.status, ...(await response.json()) }
}
export async function sampleSite(html, models) {
  const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')
  const site = await fixture(html, key, models)
  const seed = async () => {
    const entries = []
    for (let i = 0; i < catalog.length; i += 6) {
      const r = await signed(
        site.handle,
        catalog.slice(i, i + 6).map((p) => make(p.url)),
      )
      if (r.status !== 200) throw Error('Cannot load registered locations ' + r.status)
      entries.push(...r.results)
    }
    return entries
  }
  return { ...site, seed }
}

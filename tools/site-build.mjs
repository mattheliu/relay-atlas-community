import { build } from 'esbuild'
import { mkdir, cp, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const digest = process.env.REVIEW_SHA256 || ''
if (digest && !/^[0-9a-f]{64}$/.test(digest)) throw Error('Invalid review digest')
const out = resolve(process.argv[2] || '.checks/site')
await mkdir(out + '/worker', { recursive: true })
if (!(await readFile('dist/hosted.html', 'utf8')).includes('<!--COMMUNITY-->'))
  throw Error('Rebuild atlas first')
await build({
  entryPoints: ['web/worker.mjs'],
  outfile: out + '/worker/index.js',
  bundle: true,
  format: 'esm',
  define: {
    __REVIEW_DIGEST__: JSON.stringify(digest),
    __DISCOVERY_PUBLIC__: JSON.stringify(process.env.DISCOVERY_PUBLIC || ''),
  },
  loader: { '.html': 'text' },
  target: 'es2022',
  legalComments: 'none',
  charset: 'utf8',
})
await cp('web/drizzle', out + '/drizzle', { recursive: true })

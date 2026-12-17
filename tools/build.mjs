import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const read = (p) => readFile(p, 'utf8')
const packed = async (p) => (await readFile(p)).toString('base64')
const hosted = true
const res = await build({
  plugins: hosted
    ? [
        {
          name: 'public-terrain',
          setup(b) {
            b.onResolve({ filter: /^\.\/china\.js$/ }, () => ({
              path: process.cwd() + '/src/china-live.js',
            }))
          },
        },
      ]
    : [],
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  minify: true,
  legalComments: 'none',
  target: 'es2021',
})
await mkdir('dist', { recursive: true })
let html = await read('src/page.html')
let preview = ''
try {
  preview = 'data:image/webp;base64,' + (await packed('assets/preview.webp'))
} catch {}
const style =
  (await read('node_modules/maplibre-gl/dist/maplibre-gl.css')) +
  '\n' +
  ((await read('src/site.css')) + '\n' + (await read('src/china.css'))).replace(
    'BRUSH',
    await packed('assets/brush.woff2'),
  ) +
  '\n' +
  (await read('src/earth.css'))
html = html
  .replace('/*CSS*/', () => style)
  .replace('PREVIEW', preview)
  .replace('/*JS*/', () => res.outputFiles[0].text.replaceAll('</script', '<\\/script'))
const towns = await read('data/towns.tsv')
if (/<\/script/i.test(towns)) throw new Error('Invalid place data')
const gl = (await read('node_modules/maplibre-gl/dist/maplibre-gl.js')).replace(
  /\/\/# sourceMappingURL=.*$/gm,
  '',
)
html = html
  .replace('TOWN_DATA', () => towns)
  .replace('/*LIBRARY*/', () => gl.replaceAll('</script', '<\\/script'))
  .replace('EARTH_BASE', await packed('assets/earth.webp'))
const licenses = (
  await Promise.all(
    [
      'LICENSE',
      'node_modules/maplibre-gl/LICENSE.txt',
      'node_modules/three/LICENSE',
      'assets/OFL.txt',
    ].map(license),
  )
).join('\n')
html = html.replace('<!--LICENSES-->', () => ['<!--', licenses, '-->'].join('\n'))
async function license(p) {
  return (await read(p)).replaceAll('--', '—')
}
await writeFile(hosted ? 'dist/hosted.html' : 'dist/index.html', html)
await import('./assemblies.mjs')

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fixture } from '../tests/queue.mjs'
const { handle, close } = await fixture(await readFile('dist/hosted.html', 'utf8'))
const app = createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:' + app.address().port) throw Error()
    const u = new URL(req.url, 'http://' + req.headers.host)
    if (u.host !== req.headers.host || u.pathname === '/api/review') {
      res.writeHead(403)
      res.end()
      return
    }
    const parts = []
    let n = 0
    for await (const part of req) {
      n += part.length
      if (n > 12288) throw Error()
      parts.push(part)
    }
    const request = new Request(u, {
      method: req.method,
      headers: req.headers,
      body: parts.length ? Buffer.concat(parts) : undefined,
    })
    const r = await handle(request)
    res.writeHead(r.status, Object.fromEntries(r.headers))
    res.end(Buffer.from(await r.arrayBuffer()))
  } catch {
    res.writeHead(400)
    res.end()
  }
})
app.on('close', close)
app.listen(Number(process.env.PORT || 4174), '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + app.address().port + '/#open'),
)

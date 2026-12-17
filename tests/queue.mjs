import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { serve, hash } from '../web/service.mjs'
export async function fixture(html = '<!--COMMUNITY-->', discoveryKey = '', models = {}) {
  const d = new DatabaseSync(':memory:')
  d.exec(
    readFileSync('web/drizzle/0000_queue.sql', 'utf8').replaceAll('--> statement-breakpoint', ''),
  )
  d.exec(
    readFileSync('web/drizzle/0001_web_reviews.sql', 'utf8').replaceAll(
      '--> statement-breakpoint',
      '',
    ),
  )
  d.exec(
    readFileSync('web/drizzle/0002_review_desk.sql', 'utf8').replaceAll(
      '--> statement-breakpoint',
      '',
    ),
  )
  d.exec(
    readFileSync('web/drizzle/0003_discovery.sql', 'utf8').replaceAll(
      '--> statement-breakpoint',
      '',
    ),
  )
  const db = {
    prepare(q) {
      const stmt = d.prepare(q)
      let args = []
      return {
        bind(...params) {
          args = params
          return this
        },
        first() {
          return stmt.get(...args)
        },
        all() {
          return { results: stmt.all(...args), success: true }
        },
        run() {
          return { meta: stmt.run(...args) }
        },
      }
    },
    batch(items) {
      d.exec('BEGIN')
      try {
        const result = items.map((s) => s.all())
        d.exec('COMMIT')
        return result
      } catch (e) {
        d.exec('ROLLBACK')
        throw e
      }
    },
  }
  const digest = await hash('test-key')
  const handle = (req) => serve(req, db, digest, html, discoveryKey, models)
  const call = async (route, data, headers = {}) =>
    handle(
      new Request('https://site.test/api/' + route, {
        method: data ? 'POST' : 'GET',
        body: data ? JSON.stringify(data) : undefined,
        headers: { origin: 'https://site.test', 'Content-Type': 'application/json', ...headers },
      }),
    )
  const sync = async (data) => call('review', data, { 'x-relay-key': 'test-key' })
  return { handle, call, sync, db, close: () => d.close() }
}
export const sample = () => ({
  key: crypto.randomUUID().replaceAll('-', '').repeat(2),
  point: { lat: 34.34, lon: 107.12 },
  consent: true,
  submit: true,
  place: 'City',
  entry: {
    subject: 'Park',
    source: 'https://example.org/view',
    note: 'TEST_NOTE',
    credit: '用昵称署名',
    nick: 'Moss',
  },
})

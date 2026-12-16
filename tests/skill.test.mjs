import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

test('Local skill drafts are private by default and traces are opt-in counts only', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'atlas-skill-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const run = (...args) =>
    spawnSync(process.execPath, ['skills/relay-atlas-submit/scripts/submit.mjs', ...args], {
      encoding: 'utf8',
    })
  const input = join(dir, 'in.json'),
    draft = join(dir, 'draft.json'),
    trace = join(dir, 'trace.jsonl')
  await writeFile(
    input,
    JSON.stringify({ subject: 'Campus gate', note: 'Faces the square', trace: { raw: 'private' } }),
  )
  await writeFile(
    trace,
    JSON.stringify({ type: 'function_call', name: 'read_file', arguments: 'do-not-share' }),
  )
  assert.equal(run('draft', input, '--out', draft).status, 0)
  assert.equal(JSON.parse(await readFile(draft)).trace, undefined)
  assert.notEqual(run('draft', input, '--out', draft).status, 0)
  assert.equal(run('--lang', 'en', 'preview', draft).status, 0)
  assert.notEqual(run('send', draft).status, 0)
  const r = run('draft', input, '--out', join(dir, 'second.json'), '--trace', trace)
  assert.equal(r.status, 0, r.stderr)
  assert(!r.stdout.includes('do-not-share'))
  assert.match(r.stdout, /"trace"/)
  await writeFile(input, JSON.stringify({ subject: 'Campus', note: 'demo@example.org' }))
  assert.notEqual(run('draft', input, '--out', join(dir, 'blocked.json')).status, 0)
})

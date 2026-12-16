#!/usr/bin/env node
import { localized } from './language.mjs'
const args = process.argv.slice(2)
const en = args[0] === '--lang' && args[1] === 'en'
if (args[0] === '--lang') {
  if (!['en', 'zh'].includes(args[1])) throw Error('Expected --lang zh or --lang en.')
  args.splice(0, 2)
}
import { readFile, writeFile, stat } from 'node:fs/promises'
import { packet, remoteIssue, validId } from './packet.mjs'
import { summarize, maxBytes } from './trace.mjs'
const help =
  'draft INPUT.json --out FILE.json [--trace EXPLICIT.jsonl]\npreview FILE.json\ntrace EXPLICIT.jsonl'
async function file(path, limit = 64000) {
  const info = await stat(path)
  if (!info.isFile() || info.size > limit)
    throw Error('仅接收普通文件，投稿限 64 KB，轨迹限 32 MiB。')
  return readFile(path, 'utf8')
}
async function main([action, path, ...args]) {
  if (action === '--help' || !action) {
    console.log(help)
    return
  }
  if (
    !path ||
    !['trace', 'draft', 'preview'].includes(action) ||
    (action !== 'draft' && args.length)
  )
    throw Error(help)
  if (action === 'trace' && !args.length) {
    console.log(
      JSON.stringify(
        localized({ trace: summarize(await file(path, maxBytes)) }, en).trace,
        null,
        2,
      ),
    )
    return
  }
  const text = await file(path)
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw Error('无法解析接力单。请提供单个 JSON 对象。')
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('请提供单个接力单对象。')
  if (action === 'draft') {
    if (
      args[0] !== '--out' ||
      !args[1] ||
      !(args.length === 2 || (args.length === 4 && args[2] === '--trace' && args[3]))
    )
      throw Error(help)
    // An old receipt is not a request to include a trace in a new draft.
    delete raw.trace
    if (args[3]) raw.trace = summarize(await file(args[3], maxBytes))
  } else if (!validId(raw.id)) throw Error('需要带编号的接力单，请先使用 draft。')
  const data = packet(raw)
  remoteIssue(data, en) // Check for sensitive fields before writing.
  const result = JSON.stringify(localized(data, en), null, 2)
  if (action === 'draft') await writeFile(args[1], result + '\n', { mode: 0o600, flag: 'wx' })
  console.log(result)
  console.log(en ? 'Local draft only. Nothing was sent.' : '仅供本机预览，未上传。')
}
main(args).catch((e) => {
  const problem = e.code ? '无法读写文件，已有文件不会被覆盖。' : e.message
  console.error(
    en && problem !== help
      ? 'Check the local file, permission, format and privacy. Nothing was sent.'
      : problem,
  )
  process.exitCode = 1
})

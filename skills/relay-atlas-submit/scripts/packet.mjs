import { localized, englishTrace } from './language.mjs'
import { validate, makeId } from './records.mjs'
import { describeTrace } from './trace.mjs'
export const origin = 'https://github.com/mattheliu/relay-atlas-community'
export const validId = (id) => typeof id === 'string' && /^JL-[0-9A-F]{8}$/.test(id)
export function packet(input) {
  const fields = validate({ area: '其他', role: '补充记忆', credit: '先不公开', ...input })
  const id = input.id ?? makeId()
  if (!validId(id)) throw Error('编号应为 JL- 加 8 位大写十六进制字符。')
  return { id, ...fields }
}
export function remoteIssue(input, en = false) {
  const item = packet(input)
  if (!input.id) throw Error('请先保存带编号的本地接力单。')
  if (item.source) {
    let u
    try {
      u = new URL(item.source)
    } catch {
      throw Error('请使用完整公开链接。')
    }
    if (
      u.password ||
      u.username ||
      /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[::1\])/.test(u.hostname) ||
      u.hostname.endsWith('.local')
    )
      throw Error('请移除内网、个人地址或登录信息。')
  }
  // This small warning screen supplements manual review. It cannot guarantee anonymity.
  const fields = Object.values(item)
    .filter((x) => typeof x === 'string')
    .join('\n')
  if (
    /(?:file:\/\/|\/(?:Users|home|private\/var)\/|[a-z]:[\\/]Users[\\/]|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:^|\D)1[3-9]\d{9}(?!\d)|(?:github_pat_|gh[pousr]_|sk-)[\w-]{8}|bearer\s+[^\s]+|(?:access[_-]?token|authorization|api[_-]?key|password|session[_-]?id|signature|token|secret|cookie|x-amz-credential)\s*[:=]|-----BEGIN [A-Z ]*PRIVATE KEY|[\u202a-\u202e\u2066-\u2069])/i.test(
      fields,
    )
  )
    throw Error('发现疑似联系方式、登录信息或本地路径，请先在本地删去，再生成接力单。')
  const shown = localized(item, en)
  const summary = en
    ? item.trace
      ? '\n\n**Process summary**\n\n' + englishTrace(item.trace).replaceAll('\n', '  \n')
      : ''
    : item.trace
      ? '\n\n**过程摘要**\n\n' + describeTrace(item.trace).replaceAll('\n', '  \n')
      : ''
  const json = JSON.stringify(shown, null, 2)
    .replaceAll(String.fromCharCode(96), '\\u0060')
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('@', '\\u0040')
  const fence = String.fromCharCode(96).repeat(3)
  const title = en
    ? '[Relay] ' + shown.id + ' · ' + shown.area + ' · ' + shown.role
    : '[接力] ' + item.id + ' · ' + item.area + ' · ' + item.role
  const body =
    (en
      ? '**Submission ' +
        shown.id +
        '** · ' +
        shown.credit +
        '  \nFor repository members. Display and reuse need separate permission.'
      : '**接力单 ' +
        item.id +
        '** · ' +
        item.credit +
        '  \n仅供仓库成员核对。展示与素材复用另行确认。') +
    summary +
    '\n\n<!-- relay-atlas:v1 -->\n' +
    fence +
    'json\n' +
    json +
    '\n' +
    fence
  return { title, body }
}
export function readIssue(body) {
  const fence = String.fromCharCode(96).repeat(3)
  const parts = String(body)
    .replaceAll('\r\n', '\n')
    .split('<!-- relay-atlas:v1 -->\n' + fence + 'json\n')
  if (parts.length !== 2) throw Error('需要带有一份标准接力单的 Issue。')
  const chunks = parts[1].split('\n' + fence)
  if (chunks.length !== 2 || chunks[1].trim()) throw Error('请检查接力单格式。')
  let parsed
  try {
    parsed = JSON.parse(chunks[0])
  } catch {
    throw Error('Issue 接力单不是有效 JSON。')
  }
  if (!validId(parsed?.id)) throw Error('Issue 接力单编号无效。')
  return packet(parsed)
}

import { localized } from './language.mjs'
import { checkSummary } from './trace.mjs'
// The same validation is used by the portable page and the optional local inbox.
export const actions = [
  '补充记忆',
  '校对细节',
  '提供资料',
  '做模型',
  '参加评审',
  '补录作品',
  '发起新题',
]
export const creditChoices = ['先不公开', '匿名致谢', '用昵称署名']
export const zones = ['校园', '街巷', '古建', '交通', '想象', '其他']
export const limits = {
  area: 8,
  subject: 52,
  era: 20,
  role: 10,
  note: 400,
  credit: 12,
  nick: 24,
  work: 42,
  source: 380,
}
export function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('请检查投稿格式。')
  input = localized(input, false)
  const row = {}
  for (const [k, max] of Object.entries(limits)) {
    const val = input[k] ?? ''
    if (typeof val !== 'string' || val.length > max || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(val))
      throw Error('请删去过长的内容或特殊字符。')
    row[k] = val.trim()
  }
  if (!zones.includes(row.area) || !creditChoices.includes(row.credit) || !actions.includes(row.role))
    throw Error('请选择片区、角色和署名意愿。')
  if (!row.subject || !row.note) throw Error('请补上题目和具体内容。')
  if (row.credit !== '用昵称署名') row.nick = ''
  else if (!row.nick) throw Error('请填写你希望展示的昵称。')
  if (row.source && !/^https?:\/\/[^\s]+$/i.test(row.source)) throw Error('出处请填完整网页链接。')
  if (row.work && !/^[\w-]+$/.test(row.work)) throw Error('作品编号格式不正确。')
  if (input.trace !== undefined) row.trace = checkSummary(input.trace)
  return row
}
export const makeId = () => 'JL-' + crypto.randomUUID().slice(0, 8).toUpperCase()

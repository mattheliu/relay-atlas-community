// Translate fixed schema values only. Original titles, names and notes are free text.
const values = {
  其他: 'Other',
  校园: 'Campus',
  街巷: 'Streets',
  交通: 'Transit',
  想象: 'Fiction',
  古建: 'Heritage',
  补充记忆: 'Share a memory',
  校对细节: 'Correct a detail',
  提供资料: 'Provide sources',
  做模型: 'Build a model',
  参加评审: 'Review',
  补录作品: 'Add a work',
  发起新题: 'Start a project',
  先不公开: 'No public credit',
  匿名致谢: 'Anonymous thanks',
  用昵称署名: 'Credit my nickname',
  查询: 'Search',
  读取: 'Read',
  修改: 'Edit',
  执行: 'Run',
  渲染: 'Render',
  检查: 'Test',
  无法估计: 'Unknown',
  '不足 1 分钟': 'Under 1 min',
  '1–5 分钟': '1–5 min',
  '5–15 分钟': '5–15 min',
  '15–60 分钟': '15–60 min',
  '1 小时以上': '1 hr or more',
}
const forward = new Map(Object.entries(values)),
  reverse = new Map(Object.entries(values).map(([k, v]) => [v, k]))
export function localized(data, en) {
  const map = en ? forward : reverse
  const convert = (x) => map.get(x) ?? x
  const result = { ...data }
  for (const k of ['area', 'role', 'credit']) if (Object.hasOwn(data, k)) result[k] = convert(data[k])
  if (data.trace !== undefined) {
    const t = data.trace
    if (
      !t ||
      !Array.isArray(t.steps) ||
      typeof t.counts !== 'object' ||
      Array.isArray(t.counts) ||
      !t.counts
    )
      throw Error('过程摘要格式不合规，请从本地原始文件重新生成。')
    const counts = Object.fromEntries(Object.entries(t.counts).map(([k, v]) => [convert(k), v]))
    if (Object.keys(counts).length !== Object.keys(t.counts).length) throw Error('请检查投稿格式。')
    result.trace = { ...t, duration: convert(t.duration), steps: t.steps.map(convert), counts }
  }
  return result
}
export function englishTrace(t) {
  const summary = localized({ trace: t }, true).trace
  const stats = Object.entries(summary.counts).map(([k, v]) => k + ' ×' + v)
  return [
    summary.steps.join(' → ') + (summary.steps.length === 24 ? ' (up to 24 stages)' : ''),
    stats.join(' · '),
    'First to last call · ' + summary.duration,
  ].join('\n')
}

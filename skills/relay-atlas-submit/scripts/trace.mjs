// Only counters and an allowlist of stage names can cross this boundary.
// Never emit raw event fields, arbitrary tool names, text, paths or timestamps.
export const maxBytes = 32 * 1024 * 1024
export const stages = ['查询', '读取', '修改', '执行', '渲染', '检查', '其他']
const buckets = ['无法估计', '不足 1 分钟', '1–5 分钟', '5–15 分钟', '15–60 分钟', '1 小时以上']
const dictionary = [
  /^(search|web_search|web_search_call|web|web_run|web__run|fetch|lookup|webfetch|websearch|search_query|find|grep|glob)$/,
  /^(read|read_file|readfile|ls|list_files|open_file|view_image|read_mcp_resource)$/,
  /^(apply_patch|patch|edit|write|write_file|multiedit|str_replace|file_change)$/,
  /^(exec|exec_command|shell|shell_command|bash|terminal|command_execution|run_command|write_stdin|js|python)$/,
  /^(render|imagegen|image_gen|generate_image|screenshot|browser_take_screenshot|image_generation_call)$/,
  /^(test|run_tests|validate|lint|build_check|verify|check)$/,
]
const calls = new Set([
  'function_call',
  'custom_tool_call',
  'tool_call',
  'tool_use',
  'web_search_call',
  'image_generation_call',
  'command_execution',
  'file_change',
  'mcp_tool_call',
])
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
function category(name) {
  if (typeof name !== 'string' || name.length > 160) return '其他'
  // A private/custom tool is classified as "other", never copied to the output.
  const tag = name.toLowerCase().replace(/^(functions|tools|web|image_gen)\./, '')
  const n = dictionary.findIndex((r) => r.test(tag))
  return n < 0 ? '其他' : stages[n]
}
export function checkSummary(s) {
  const invalid = () => {
    throw Error('过程摘要格式不合规，请从本地原始文件重新生成。')
  }
  if (
    !object(s) ||
    s.v !== 1 ||
    Object.keys(s).some((k) => !['v', 'duration', 'counts', 'steps'].includes(k))
  )
    invalid()
  if (
    !object(s.counts) ||
    Object.keys(s.counts).some((k) => !stages.includes(k)) ||
    !buckets.includes(s.duration)
  )
    invalid()
  if (
    !Array.isArray(s.steps) ||
    !s.steps.length ||
    s.steps.length > 24 ||
    s.steps.some((x, i) => !stages.includes(x) || s.steps[i - 1] === x)
  )
    invalid()
  let total = 0
  const counts = {}
  for (const key of stages) {
    if (!Object.hasOwn(s.counts, key)) continue
    const n = s.counts[key]
    if (!Number.isSafeInteger(n) || n <= 0 || s.steps.filter((t) => t === key).length > n) invalid()
    total += n
    counts[key] = n
  }
  if (total === 0 || total > 250000 || s.steps.some((x) => !Object.hasOwn(counts, x))) invalid()
  return { v: 1, duration: s.duration, counts, steps: [...s.steps] }
}
export function summarize(raw) {
  if (
    typeof raw !== 'string' ||
    raw.length > maxBytes ||
    new TextEncoder().encode(raw).length > maxBytes
  )
    throw Error('请选用 32 MiB 以内的 JSON 或 JSONL 轨迹文件。')
  let events
  try {
    const doc = raw.trim()
    if (!doc) throw Error()
    let value
    try {
      value = JSON.parse(doc)
    } catch {
      value = doc
        .split(/\r?\n/)
        .filter((x) => x.trim())
        .map((line) => JSON.parse(line))
    }
    events = Array.isArray(value) ? value : Array.isArray(value?.events) ? value.events : [value]
  } catch {
    throw Error('无法解析轨迹。请检查 JSON 或每行一条事件的 JSONL，未附加内容。')
  }
  let lo = Infinity,
    hi = -Infinity,
    timeEvents = 0,
    n = 0
  const counts = {},
    steps = [],
    seen = new Set()
  function add(call, stamp) {
    if (!object(call) || !calls.has(call.type)) return
    const key = call.call_id ?? call.id
    if (typeof key === 'string' && key.length > 0) {
      if (seen.has(key)) return
      seen.add(key)
    }
    const stage = category(
      ['command_execution', 'file_change', 'web_search_call', 'image_generation_call'].includes(
        call.type,
      )
        ? call.type
        : (call.name ?? call.tool),
    )
    counts[stage] = (counts[stage] || 0) + 1
    if (steps.length < 24 && steps.at(-1) !== stage) steps.push(stage)
    n++
    if (typeof stamp === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(stamp)) {
      const ms = Date.parse(stamp)
      if (Number.isFinite(ms)) {
        lo = Math.min(lo, ms)
        hi = Math.max(hi, ms)
        timeEvents++
      }
    }
  }
  for (const event of events) {
    if (!object(event)) continue
    const stamp = event.timestamp
    if (event.type === 'response_item') add(event.payload, stamp)
    else if (event.type === 'item.completed') add(event.item, stamp)
    else if (event.type === 'assistant' && Array.isArray(event.message?.content)) {
      for (const part of event.message.content) if (part?.type === 'tool_use') add(part, stamp)
    } else add(event, stamp)
  }
  if (!n) throw Error('未识别到结构化工具调用。不会转发原始内容，可以跳过轨迹直接投稿。')
  const sec = (hi - lo) / 1000
  const duration =
    buckets[timeEvents < 2 ? 0 : sec < 60 ? 1 : sec < 300 ? 2 : sec < 900 ? 3 : sec < 3600 ? 4 : 5]
  return checkSummary({ v: 1, duration, counts, steps })
}
export function describeTrace(value) {
  const s = checkSummary(value)
  return [
    s.steps.join(' → ') + (s.steps.length === 24 ? '（最多 24 段）' : ''),
    Object.entries(s.counts)
      .map(([k, v]) => k + ' ' + v + ' 次')
      .join(' · '),
    s.duration === '无法估计' ? '无法估计首末调用间隔' : '首末调用间隔 · ' + s.duration,
  ].join('\n')
}

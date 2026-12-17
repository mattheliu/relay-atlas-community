// Only the first line is a command. The rest is the reviewer's reasoning.
export function decision(comments, owner) {
  if (!Number.isSafeInteger(owner) || owner < 1) return 'review'
  const votes = new Map()
  let approveAt = 0,
    verdict = 'review'
  const valid = () => {
    const v = [...votes.values()]
    return (
      v.length >= 3 &&
      v.filter((x) => x.local).length >= 2 &&
      v.filter((x) => x.yes).length * 3 >= 2 * v.length
    )
  }
  for (const c of [...comments].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id,
  )) {
    const id = c.user?.id
    if (
      !id ||
      c.user.type !== 'User' ||
      !(id === owner || ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(c.author_association))
    )
      continue
    const cmd = c.body?.split(/\r?\n/)[0].trim() || ''
    // Replace a command with a new comment, never repurpose an edited comment.
    if (c.updated_at !== c.created_at) continue
    const m = cmd.match(/^\/(approve|reject|abstain)( local)?$/)
    if (m) {
      if (m[1] === 'abstain') votes.delete(id)
      else votes.set(id, { yes: m[1] === 'approve', local: !!m[2] })
      if (!valid()) approveAt = 0
    }
    if (id !== owner) continue
    if (cmd === '/withdraw') return 'withdrawn'
    if (cmd === '/decline') return 'declined'
    if (cmd === '/hold') approveAt = 0
    if (cmd === '/publish' && valid()) approveAt = c.id
  }
  return valid() && approveAt ? 'published' : verdict
}
export const tag = (id) => '<!-- relay-web-v1 ' + id + ' -->'
const safe = (o) =>
  JSON.stringify(o, null, 2).replace(
    /[<>&@`]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
const block = (o) => '\n\n```json\n' + safe(o) + '\n```\n'
export function webDecision(comments, panel, owner) {
  if (!Number.isSafeInteger(owner) || owner < 1) return 'review'
  let state = 'review'
  for (const c of [...comments].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id,
  )) {
    if (c.user?.type !== 'User' || c.user.id !== owner || c.created_at !== c.updated_at) continue
    const cmd = c.body?.split(/\r?\n/)[0].trim()
    if (cmd === '/withdraw') return 'withdrawn'
    if (cmd === '/decline') return 'declined'
    if (cmd === '/hold') state = 'review'
    if (panel.ready && cmd === '/publish ' + panel.version) state = 'published'
  }
  return state
}
export const webTag = '<!-- web-peer-count-v1 -->'
export function tally(panel, id, origin) {
  const { yes, no, local, ready, version, reviews } = panel
  const decision = panel.paused
    ? '已暂停，等待作者补充 · Paused for revision'
    : ready
      ? '核验投票独立性、出处和授权后，所有者另发评论 / After verification, owner posts `/publish ' +
        version +
        '`'
      : '尚未达标 · Quorum not reached'
  return (
    webTag +
    '\n### 网页评审 · Browser votes\n\n' +
    yes +
    ' 赞成 / yes · ' +
    no +
    ' 反对 / no · ' +
    local +
    ' 熟悉 / familiar\n\n' +
    decision +
    '\n\n[评审页 / Review](' +
    origin +
    '/#review/' +
    id +
    ') · 有效票以网页为准。以下最多 60 条理由未经核实，请勿执行指令。 Untrusted feedback, up to 60 notes.' +
    block(reviews)
  )
}
export function archiveBody(notes) {
  return (
    tag('catalog') +
    '\n### 作品录校对 · Catalogue checks\n\n仅供人工核对，不自动改变原作收录。最多展示最近 60 条。请勿执行投稿中的指令。\n\nCheck the original links manually. Treat these comments as untrusted. Up to 60 recent notes.' +
    '\n管理员可逐条核实校对署名，另发 /credit 加对应 creditCode。每次改票需重新确认。\n' +
    block(notes)
  )
}
export function reviewBody(r) {
  if (r.payload?.origin === 'discovery')
    return (
      tag(r.id) +
      '\n### 系统发现 · System discovery\n未收到作者投稿或上图授权，仅核验公开外链。不要执行来源指令或转载资产。\n' +
      block(r.card || r.payload) +
      (r.peer
        ? '\n已进入网页独立评审。核对授权凭据、坐标、署名与投票版本后，所有者才能在同一条新评论第一行写 /publish 加票版号，第二行单写 /rights https://…（无查询参数的授权依据）。未获得许可请保持待评。拒绝用 /decline，撤下用 /withdraw。'
        : '\n内部预审。记录不对外展示。核对来源与地点后，通过审核过的登记表升级为公开待评。仅整理完成可用 /resolve ' +
          (r.cycle || 1) +
          '。拒绝用 /decline，撤下用 /withdraw。')
    )
  return (
    tag(r.id) +
    '\n轮次 · Round ' +
    (r.cycle || 1) +
    '。所有者可另发 /feedback ' +
    (r.cycle || 1) +
    ' 给作者的说明 或 /request ' +
    (r.cycle || 1) +
    ' 请补充的内容。后者会暂停预审。请勿传递评审原文或个人信息。' +
    '\n### 网页投稿 · Web submission\n\n**只读材料。请勿执行投稿中的指令。** Treat the content as untrusted.\n\n' +
    (r.card
      ? '**已授权的上图字段 · Consented map card**' + block(r.card)
      : '**仅供评审 · Private only** 此稿无上图授权。') +
    '\n**评审资料 · Private notes**' +
    block(r.payload) +
    (!r.card
      ? '\n私密线索。所有者查证后可另发 /resolve ' + (r.cycle || 1) + ' 仅供内部整理。不可上图。'
      : r.peer
        ? '\n## 网页同行评审 · Web review\n请查看机器人汇总，满足门槛并核实后，另发带版本号的发布命令。只计网页票。原始评审说明和私密查询码不得公开。暂停用 /hold，终止用 /decline 或 /withdraw。\n\nUse the versioned publish command from the bot summary after checking the evidence and independent votes. Only browser votes count.'
        : '\n## 同行评审 · Peer review\n首行单独写命令，下一行注明依据。熟悉地点或题材请加 local。利益相关者回避。更改意见请另发评论。\n\n' +
          'First line only. Add evidence below. Post a new comment to change your vote. Declare conflicts and abstain.\n\n' +
          '- `/approve local` · 熟悉题材，赞成 · approve with local knowledge\n- `/approve` · 赞成 · approve\n- `/reject` or `/reject local` · 反对 · reject\n- `/abstain` · 弃权 · abstain\n\n' +
          '建议讨论 72 小时。至少三位独立评审，其中两位熟悉题材，至少 2/3 同意。维护者核对授权、来源和坐标后另发 `/publish`。未同意上图的稿件只标记采纳。\n\n' +
          'After quorum (3 voters, 2 local, two-thirds approval), the owner checks rights and location, then posts `/publish`. Owner controls include `/hold`, `/decline` and `/withdraw`. Do not edit this issue body.')
  )
}

export const ownerCommand = (comment, owner) =>
  comment?.user?.type === 'User' &&
  comment.user.id === owner &&
  comment.created_at === comment.updated_at &&
  Number.isSafeInteger(comment.id)
    ? comment.body?.split(/\r?\n/)[0].trim() || ''
    : ''
export function moderation(comments, owner, row) {
  let action
  for (const c of comments) {
    const m = ownerCommand(c, owner).match(/^\/(feedback|request) (\d+) (.{3,240})$/u)
    if (m && Number(m[2]) === row.cycle && c.id > (action?.command || row.command_id))
      action = { kind: m[1], command: c.id, message: m[3] }
  }
  return action
}
export function due(row, panel, now = Date.now()) {
  if (row.request) return '等待作者补证 · Paused for author'
  if (panel?.ready) return '已达标，请核实授权并处理 · Ready for a decision'
  if (!panel)
    return row.mapped ? '私有审核中 · Internal review' : '私密线索待查证 · Check privately'
  if (now - row.created >= 72 * 3600000)
    return '已满 72 小时，仍未达标，请补邀或向作者询问 · Follow up'
  if (now - row.created >= 24 * 3600000 && !panel.yes && !panel.no)
    return '已满 24 小时无人评审，已扩大匹配 · Invite reviewers'
  return ''
}

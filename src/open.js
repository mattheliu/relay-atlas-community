export const project = 'https://github.com/mattheliu/relay-atlas-community'

// Public links are fixed. Private receipts, locations, and drafts never enter them.
export function openCommunity({ body, display, title }) {
  display('read', 'Relay Atlas')
  const route = (dest, label, note, path) =>
    '<a class="open-route" href="' +
    dest +
    '"' +
    (dest.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '') +
    '><svg viewBox="0 0 32 32" aria-hidden="true">' +
    path +
    '</svg>' +
    '<span><strong>' +
    label +
    '</strong><span>' +
    note +
    '</span></span></a>'
  body.innerHTML =
    '<section class="open-atlas">' +
    title('开源共建') +
    '<p>记得校门朝哪边开？这样的细节，也能帮人把一所学校搭得更像。</p>' +
    '<div class="open-paths">' +
    route(
      '#start',
      '放一件作品上地图',
      '贴上原作链接，选好地点和署名。无需账号。',
      '<path d="m3 11 9-4v18l-9 4zm9-4 9 4v18l-9-4m9-10v14l8-4V15"/><circle cx="24" cy="7" r="4"/>',
    ) +
    route(
      '#review',
      '帮忙看一看',
      '找一处熟悉的地方，写下依据，再投一票。',
      '<circle cx="14" cy="14" r="10"/><path d="m21 21 8 8M9 14l4 4 6-7"/>',
    ) +
    route(
      project,
      '一起做网站 · GitHub',
      '看源码，提改进，或从修正一个地名开始。',
      '<circle cx="8" cy="6" r="3"/><circle cx="24" cy="8" r="3"/><circle cx="8" cy="26" r="3"/><path d="M8 9v14m16-12c0 11-16 3-16 12"/>',
    ) +
    route(
      project + '/tree/main/skills/relay-atlas-submit',
      '用 AI 整理投稿',
      '安装投稿 Skill，先在本地预览。原始对话留在本机。',
      '<path d="M17 4H5v24h21V16M10 23l2-6L25 4l4 4-13 13zM21 8l4 4"/>',
    ) +
    '</div><div class="open-links">' +
    '<a href="' +
    project +
    '/blob/main/CONTRIBUTING.md" rel="noopener noreferrer" target="_blank">贡献指南</a>' +
    '<a href="' +
    project +
    '/issues" rel="noopener noreferrer" target="_blank">公开讨论</a>' +
    '<a href="#people">署名簿</a></div>' +
    '<p class="privacy">GitHub 讨论对所有人可见。私密线索请走网页投稿，别贴回执或会话记录。</p></section>'
}

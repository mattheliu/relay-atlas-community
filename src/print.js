import { tr, english } from './locale.js'
// Use a live WebGL frame for the invitation. No third-party images or user posts.
export async function invitation(region, number, canvas) {
  await document.fonts.ready
  const art = document.createElement('canvas')
  art.width = 1080
  art.height = 1440
  const g = art.getContext('2d'),
    ink = '#202721',
    rust = '#c94326',
    serif = '"Songti SC","Noto Serif CJK SC","SimSun",serif'
  const text = (s, x, y, font, color = ink, max = 920) => {
    g.fillStyle = color
    g.font = font
    g.fillText(tr(s), x, y, max)
  }
  const line = (x, y, u, v, c = '#b3b2a1') => {
    g.strokeStyle = c
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.lineWidth = 2
    g.stroke()
  }
  g.fillStyle = '#f7f5ed'
  g.fillRect(0, 0, 1080, 1440)
  text('Relay Atlas', 68, 101, 'italic bold 50px Georgia,serif')
  text('全民建模计划', english() ? 660 : 760, 98, 'bold 34px ' + serif, ink, 340)
  line(68, 145, 1012, 145)
  text(region.name, 61, 336, english() ? 'italic 112px Georgia' : '165px Brush,' + serif, ink, 590)
  text(
    english() ? 'District ' + number : '第 ' + number + ' 区',
    english() ? 740 : 435,
    303,
    'bold 32px ' + serif,
    rust,
  )
  if (!english()) text('接力集', 795, 316, '65px Brush,' + serif)
  const W = canvas.naturalWidth || canvas.width,
    H = canvas.naturalHeight || canvas.height
  // Fixed paper crop. On narrow display panels leave a little more breathing room.
  const zoom = { campus: 1.23, street: 1.36, past: 1.23, rail: 1.32, dream: 1.27 }
  const shift = { campus: 14, street: 112, past: -63, rail: 45, dream: -43 }
  const live = canvas.tagName === 'CANVAS'
  const k = Math.max(944 / W, 685 / H) * (live && W / H > 0.77 ? zoom[region.id] : 1)
  const offset = live ? shift[region.id] : 0
  g.save()
  g.beginPath()
  g.rect(68, 399, 944, 685)
  g.clip()
  g.fillStyle = '#eeebde'
  g.fillRect(68, 399, 944, 685)
  g.drawImage(canvas, 540 - (W * k) / 2, 741.5 + offset - (H * k) / 2, W * k, H * k)
  g.restore()
  text(region.title, 68, 1153, 'bold 37px ' + serif, rust)
  text(region.ask, 68, 1242, 'bold 46px ' + serif)
  line(68, 1301, 1012, 1301)
  text(
    english() ? 'Share one detail with the next contributor.' : '写下你想补的一处细节，发给下一位。',
    68,
    1373,
    '32px ' + serif,
    ink,
    730,
  )
  text(number + ' / 05', 833, 1374, 'italic 40px Georgia,serif')
  const link = document.createElement('a')
  link.download = english()
    ? 'Relay-Atlas-' + region.id + '.png'
    : '接力集-' + region.name + '邀请.png'
  const blob = await new Promise((ok) => art.toBlob(ok, 'image/png'))
  if (!blob) throw Error('图片生成失败')
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}

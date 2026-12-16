// The hosted build navigates on the global relief, without redistributing local boundary files.
import cities from '../data/cities.json' with { type: 'json' }
export function chinaMap({ display, body, link, esc, works }) {
  const provinces = new Map()
  for (const c of cities) {
    if (!provinces.has(c.province)) provinces.set(c.province, [])
    provinces.get(c.province).push(c)
  }
  function directory() {
    display('read', '中国地图', 'china')
    body.innerHTML =
      '<h2 id="dt">分省目录</h2><p>按城市查找首辑作品，也可以在地球上选择任何地点。</p>' +
      Array.from(
        provinces,
        ([province, entries]) =>
          '<h3 class="loc">' +
          esc(province) +
          '</h3><div class="loclist">' +
          entries
            .map((c) => {
              const count = works.filter(
                (w) => w.area === (c.city === c.province ? c.city : c.province + ' · ' + c.city),
              ).length
              return link(
                'earth/' + c.geonameId,
                esc(c.city) + (count ? '<sup>' + count + '</sup>' : ''),
                '',
              )
            })
            .join('') +
          '</div>',
      ).join('') +
      '<div class="flow">' +
      link('earth/reg-0', '山东') +
      link('earthinfo', '地图说明') +
      '</div>'
  }
  return { directory }
}

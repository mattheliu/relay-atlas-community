import { sampleSite, catalog } from './discovery.mjs'
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const live = process.argv.includes('--live')
const base = live ? 'https://relay-atlas.leonliuzx.chatgpt.site' : 'https://site.test'
const label = live ? 'production' : 'preview'
const tmp = '.checks/discovery/' + label
mkdirSync(tmp, { recursive: true })
const local = live
  ? null
  : await sampleSite(
      readFileSync('dist/hosted.html', 'utf8'),
      (await import('../dist/assemblies.js')).default,
    )
if (local) await local.seed()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const errors = []
try {
  for (const [width, height, lang] of [
    [1350, 860, 'zh'],
    [390, 844, 'en'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' })
    const p = await ctx.newPage()
    p.setDefaultTimeout(live ? 22000 : 15500)
    p.on('pageerror', (e) => {
      console.warn(e.message.slice(0, 150), e.stack?.slice(0, 240))
      errors.push(e.message.slice(0, 110))
    })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 100))
    })
    if (local)
      await p.route('**/*', async (route) => {
        const r = route.request()
        if (!r.url().startsWith(base + '/')) return route.abort()
        const res = await local.handle(
          new Request(r.url(), {
            method: r.method(),
            headers: r.headers(),
            body: r.postData() || undefined,
          }),
        )
        await route.fulfill({
          status: res.status,
          headers: Object.fromEntries(res.headers),
          body: await res.text(),
        })
      })
    const goto = async (path) => {
      await p.goto(base + '/?lang=' + lang + '#' + path)
      await p.waitForTimeout(450)
    }
    const snap = async (name) => {
      await p.waitForTimeout(280)
      await p.screenshot({ path: tmp + '/' + name + width + '.jpg', quality: 83 })
      assert(
        await p.evaluate(() => {
          const box = document.querySelector('dialog[open] #body')
          return !box || box.scrollWidth <= box.clientWidth + 3
        }),
        name + ' overflow',
      )
    }
    await goto('earth')
    console.log(
      'home',
      await p
        .locator('body')
        .innerText()
        .then((x) => x.slice(0, 160)),
      errors,
    )
    await p.waitForSelector('.discovery-nav')
    await snap('home')
    const cards = await p.evaluate(() => fetch('/api/discoveries').then((r) => r.json()))
    assert.equal(cards.length, catalog.length)
    const delft = cards.find((x) => x.assembly),
      fudan = cards.find((x) => x.author === 'bennix')
    assert(delft && fudan)
    await p.locator('.discovery-nav [href="#discover"]').click()
    await p.waitForSelector('#items a.record')
    await snap('list')
    assert.equal(await p.locator('#items a.record').count(), cards.length)
    await p.selectOption('#use', 'listed')
    assert((await p.locator('#items a.record').count()) >= 84)
    await p.selectOption('#use', 'tested')
    assert.equal(await p.locator('#items a.record').count(), cards.filter((x) => x.checked).length)
    const kowloon = cards.find((x) => x.url === 'https://hkcity3d.itch.io/hk-3d-city')
    assert(kowloon?.checked)
    await p.locator('#items a.record[href="#work/' + kowloon.id + '"]').click()
    await p.waitForSelector('#body .primary-launch')
    assert.equal(
      await p.locator('#body .primary-launch').getAttribute('href'),
      'https://hudli123.github.io/hk-neon-arcade-/hkcity.html',
    )
    assert.equal(await p.locator('#body a[href="' + kowloon.url + '"]').count(), 1)
    assert((await p.locator('#body').innerText()).includes(lang === 'en' ? 'flew over Kowloon' : '飞过九龙街区'))
    await snap('kowloon')
    await goto('earth')
    await p.locator('#worldq').fill('Fudan')
    await p
      .locator('#worldmatches a[href="#work/' + fudan.id + '"]')
      .first()
      .click()
    await p.waitForSelector('.primary-launch')
    assert.equal(
      await p.locator('.primary-launch').getAttribute('href'),
      'https://bennix.github.io/FudanCampus/',
    )
    await snap('card')
    if (live && width > 500) {
      const opened = ctx.waitForEvent('page')
      await p.locator('.primary-launch').click()
      const game = await opened
      await game.waitForURL('https://bennix.github.io/FudanCampus/', { waitUntil: 'commit' })
      await game.getByText('开始步行漫游', { exact: false }).first().click({ timeout: 20000 })
      await game.getByText('退出步行', { exact: false }).first().waitFor({ timeout: 35000 })
      await game.screenshot({ path: tmp + '/external.jpg', timeout: 18000 })
      await game.close()
    }
    await p.locator('#body a[href="#review/' + fudan.id + '"]').click()
    await p.waitForSelector('#peerState')
    await p.waitForSelector('#peerDetail a[href="#work/' + fudan.id + '"]')
    await snap('review')
    await goto('earth/' + fudan.cityId)
    await p.waitForSelector('a.earth-work[href="#work/' + fudan.id + '"]')
    assert((await p.locator('a.earth-work').count()) >= 3)
    await snap('city')
    await goto('models')
    await p.locator('#items a[href="#work/' + delft.id + '"]').click()
    await p.waitForSelector('.primary-launch')
    await snap('asset')
    await p.locator('.primary-launch').click()
    await p.waitForSelector('body[data-ready=true]')
    assert.equal(await p.locator('#count').textContent(), '944')
    await snap('building')
    await p.click('#undo')
    assert.equal(await p.locator('#count').textContent(), '196')
    await p.click('[data-lod="2.2"]')
    assert.equal(await p.locator('#count').textContent(), '1,640')
    await p.click('[data-region="1"]')
    await p.click('[data-lod="swap"]')
    assert.equal(await p.locator('#count').textContent(), '944')
    await p.click('#undo')
    assert.equal(await p.locator('#count').textContent(), '196')
    await snap('restore')
    console.log(
      JSON.stringify({
        label,
        width,
        lang,
        fudan: fudan.id,
        delft: delft.id,
        verified: cards.length,
        errors,
      }),
    )
    await ctx.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  local?.close()
}

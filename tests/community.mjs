import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { readFile, mkdir } from 'node:fs/promises'
import { fixture } from './queue.mjs'
import { decision as evaluate } from '../web/review.mjs'
const site = 'https://site.test'
const { handle, sync, close } = await fixture(await readFile('dist/hosted.html', 'utf8'))
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
await mkdir('.checks/web', { recursive: true })
try {
  for (const [width, height, lang] of [
    [1366, 885, 'zh'],
    [390, 844, 'en'],
    [320, 640, 'zh'],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } })
    p.setDefaultTimeout(6000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
    })
    await p.route('**/*', async (route) => {
      const r = route.request()
      if (!r.url().startsWith(site)) {
        errors.push('unexpected request')
        return route.abort()
      }
      const res = await handle(
        new Request(r.url(), {
          method: r.method(),
          body: r.postData() || undefined,
          headers: r.headers(),
        }),
      )
      await route.fulfill({
        status: res.status,
        headers: Object.fromEntries(res.headers),
        body: await res.text(),
      })
    })
    const go = async (page) => {
      await p.goto(site + '/?lang=' + lang + '#' + page)
      await p.waitForTimeout(300)
    }
    const snap = async (name) => {
      await p.waitForTimeout(370)
      await p.screenshot({ path: '.checks/web/' + name + width + '.png' })
      assert(
        await p.evaluate(() => {
          const x = document.querySelector('dialog[open] #body')
          return !x || x.scrollWidth <= x.clientWidth + 3
        }),
        name + ' wide',
      )
    }
    await go('earth')
    await p.waitForSelector('#globeview.ready')
    await snap('home')
    await go('china')
    await p.waitForSelector('#planetpanel a[href="#locations"]')
    await p.waitForTimeout(600)
    await snap('cn')
    await p.click('#planetpanel a[href="#locations"]')
    await p.waitForSelector('#body a[href="#earth/10942359"]')
    assert((await p.locator('#body a[href^="#earth/"]').count()) >= 25)
    await p.click('#body a[href="#earth/10942359"]')
    await p.waitForSelector('#planetpanel a[href="#start/@10942359"]')
    await go('earth')
    await p.click('header .new')
    await p.waitForSelector('#sendGuest')
    await p.fill('[name=subject]', 'Park · 旧校门')
    await p.fill('[name=place]', '宝鸡')
    await p.locator('#placesPick button').first().click()
    assert.match(await p.inputValue('[name=pin]'), /34\./)
    await p.fill('[name=source]', 'https://example.org/park')
    await p.fill('[name=note]', 'PRIVATE_MEMO')
    await p.fill('[name=nick]', '阿木')
    await snap('form')
    await p.check('[name=consent]')
    await p.fill('[name=subject]', 'Park · 旧校门 2')
    assert(!(await p.isChecked('[name=consent]')))
    await p.check('[name=consent]')
    await p.locator('[type=submit]').scrollIntoViewIfNeeded()
    await snap('consent')
    await p.click('[type=submit]')
    await p.waitForSelector('#status')
    const key = await p.inputValue('[name=key]')
    assert.equal(key.length, 64)
    await snap('receipt')
    const [row] = await (await sync({ action: 'queue' })).json()
    assert.equal(row.card.author, '阿木')
    const data = { id: row.id, issue: width, revision: 0 }
    assert.equal((await sync({ ...data, action: 'link' })).status, 200)
    await p.click('#tracking button')
    await p.waitForFunction(() =>
      /同行评审中|In peer review/.test(document.querySelector('#status').textContent),
    )
    const state = decision(
      ['/approve local', '/approve local', '/reject', '/publish'].map((body, i) => ({
        user: { id: i === 3 ? 900000 : i + 1, type: 'User' },
        author_association: 'COLLABORATOR',
        body,
        id: i + 1,
        created_at: '2026-03-01',
        updated_at: '2026-03-01',
      })),
    )
    assert.equal((await sync({ ...data, action: 'decision', revision: 1, state })).status, 200)
    await p.click('#tracking button')
    await p.click('#findPublished')
    await p.waitForSelector('#dt[data-verbatim]')
    assert.equal(await p.innerText('#dt'), 'Park · 旧校门 2')
    assert(!(await p.evaluate(() => document.documentElement.innerHTML.includes('PRIVATE_MEMO'))))
    await snap('work')
    await p.click('#body a[href*="#earth/pin-"]')
    await p.waitForSelector('#planetpanel .earth-work')
    assert.match(await p.innerText('#planetpanel'), /阿木/)
    await snap('pin')
    await go('people')
    assert.match(await p.innerText('#body'), /阿木/)
    await go('index')
    await p.click('[data-zone=community]')
    assert.equal(await p.locator('#items .record').count(), 1)
    await go('track')
    await p.fill('[name=key]', key)
    await p.click('#tracking button')
    await p.click('#removePost')
    await p.click('#confirmRemove')
    await p.waitForURL('**/?removed=1#track')
    await p.waitForSelector('#tracking')
    assert.equal(await p.locator('.earthpoint[data-verbatim]').count(), 0)
    await go('start/@34.3500,107.1200')
    assert.equal(await p.inputValue('[name=pin]'), '34.3500,107.1200')
    await p.click('#privateMode')
    assert(await p.isHidden('#publicPreview'))
    await p.close()
    console.log('Guest -> review -> published -> removed', width, 'OK')
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('Errors', errors.slice(0, 5))
  await browser.close()
  close()
}

function decision(...args) {
  return evaluate(...args, 900000)
}

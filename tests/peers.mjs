import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { readFile, mkdir } from 'node:fs/promises'
import { fixture } from './queue.mjs'
import { sample } from './queue.mjs'
const site = 'https://site.test'
const { handle, sync, call, close } = await fixture(await readFile('dist/hosted.html', 'utf8'))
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

    const sampleData = sample()
    const { id } = await (
      await call('submit', { ...sampleData, device: sample().key, peer: true })
    ).json()
    await go('earth')
    await p.click('#planetpanel a[href="#review"]')
    await p.waitForSelector('#pendingList .peer-row')
    await snap('reviews')
    await p.click('#pendingList a[href="#review/' + id + '"]')
    await p.waitForSelector('#ballot')
    assert(!/TEST_NOTE|Moss/.test(await p.innerText('#body')))
    await snap('peer')
    await p.click('label:has([value="yes"]) span')
    await p.fill('[name=reason]', 'The library is north of the bell tower.')
    await p.check('[name=familiar]')
    await p.check('[name=independent]')
    await p.click('#ballot [type=submit]')
    await p.waitForSelector('#editBallot')
    await snap('tally')
    assert.equal(await p.locator('.peer-counts b').first().innerText(), '1')
    await p.click('#editBallot')
    await p.click('label:has([value="no"]) span')
    await p.check('[name=independent]')
    await p.click('#ballot [type=submit]')
    await p.waitForSelector('#undoBallot')
    assert.equal(await p.locator('.peer-counts b').first().innerText(), '0')
    await p.reload()
    await p.click('#undoBallot')
    await p.waitForSelector('#ballot')
    await call('withdraw', { key: sampleData.key })
    await go('review')
    await p.fill('#peerSearch', 'Caltech')
    await p.locator('#checks a').first().click()
    await p.waitForSelector('#ballot')
    await snap('peerCatalog')
    await go('start/@34.35,107.12')
    await p.fill('[name=subject]', 'School')
    await p.fill('[name=place]', 'Baoji')
    await p.fill('[name=source]', 'https://example.org/school')
    await p.fill('[name=note]', 'Private note for review')
    await p.fill('[name=nick]', 'Tester')
    await p.check('[name=consent]')
    await p.check('[name=peer]')
    await p.click('#sendGuest [type=submit]')
    await p.waitForSelector('#status')
    const receipt = await p.inputValue('[name=key]')
    await p.click('#progress a[href^="#review/"]')
    await p.waitForSelector('#peerState a[href="#review"]')
    assert.equal(await p.locator('#ballot').count(), 0)
    await call('withdraw', { key: receipt })
    await p.close()
    console.log('Open review, edit, undo, search and conflict check', width, 'OK')
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('Errors', errors.slice(0, 5))
  await browser.close()
  close()
}

import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import { fixture } from './queue.mjs'
import { project } from '../src/open.js'

const external = process.argv[2]
const site = external || 'https://site.test'
const fixtureApp = external ? null : await fixture(await readFile('dist/hosted.html', 'utf8'))
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
await mkdir('.checks/web', { recursive: true })
try {
  for (const [width, height, lang] of [
    [1440, 920, 'zh'],
    [1024, 768, 'en'],
    [768, 705, 'en'],
    [390, 844, 'zh'],
    [320, 640, 'en'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    page.setDefaultTimeout(12000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 120))
    })
    if (!external)
      await page.route('**/*', async (route) => {
        const req = route.request()
        if (new URL(req.url()).origin !== site || req.method() !== 'GET') {
          errors.push('unexpected request')
          return route.abort()
        }
        const r = await fixtureApp.handle(new Request(req.url()))
        return route.fulfill({
          status: r.status,
          headers: Object.fromEntries(r.headers),
          body: Buffer.from(await r.arrayBuffer()),
        })
      })
    const response = await page.goto(site + '/?lang=' + lang + '#earth')
    assert.equal(response.status(), 200)
    const nav = page.locator('nav a[href="#open"]')
    const menu = page.locator('header .mobile-menu')
    await page.locator('header .new').waitFor()
    await page.waitForFunction(() => document.getElementById('planetpanel').textContent.length > 4)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(420)
    const screenshot = (label) =>
      page.screenshot({
        path: '.checks/web/' + (external ? 'live' : 'dev') + '-' + label + '-' + width + '.png',
      })
    await screenshot('home')
    assert(
      await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('header > *')]
          .map((n) => n.getBoundingClientRect())
          .filter((r) => r.width)
        return nodes.every(
          (r, i) =>
            r.left >= 0 && r.right <= innerWidth + 1 && (!i || r.left >= nodes[i - 1].right - 1),
        )
      }),
      'header collision at ' + width,
    )
    if (await nav.isVisible()) await nav.click()
    else {
      await menu.click()
      await page.locator('#body a[href="#open"]').first().click()
    }
    await page.locator('.open-atlas').waitFor()
    const title = page.locator('#dt')
    const english = lang === 'en'
    assert.equal(await title.textContent(), english ? 'Open source' : '开源共建')
    const links = page.locator('.open-atlas a')
    assert.deepEqual(await links.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href'))), [
      '#start',
      '#review',
      project,
      project + '/tree/main/skills/relay-atlas-submit',
      project + '/blob/main/CONTRIBUTING.md',
      project + '/issues',
      '#people',
    ])
    assert.equal(await page.locator('.open-atlas [target="_blank"][rel~="noreferrer"]').count(), 4)
    assert(await page.locator('#body').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
    if (english) assert(!/[\u4e00-\u9fff]/.test(await page.locator('.open-atlas').innerText()))
    await page.waitForTimeout(210)
    await screenshot('open')
    await page.locator('#panel [data-language]').click()
    assert.equal(await title.textContent(), english ? '开源共建' : 'Open source')
    await links.nth(1).click()
    await page.waitForURL((url) => url.hash === '#review')
    await page.waitForFunction(
      () => !document.querySelector('.open-atlas') && document.querySelector('#dt'),
    )
    await page.goBack()
    await links.first().click()
    await page.locator('#sendGuest').waitFor()
    await page.close()
    console.log('Navigation, contribution paths and languages OK', width)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  fixtureApp?.close()
}

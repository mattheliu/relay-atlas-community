import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import { fixture, sample } from './queue.mjs'
const site = 'https://site.test'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const html = await readFile('dist/hosted.html', 'utf8')
const errors = []
await mkdir('.checks/web', { recursive: true })
try {
  for (const [width, height, lang] of [
    [1366, 895, 'zh'],
    [390, 844, 'en'],
    [320, 715, 'zh'],
  ]) {
    const { handle, call, sync, close, db } = await fixture(html)
    const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 120))
    })
    await p.route('**/*', async (rt) => {
      const r = rt.request()
      if (!r.url().startsWith(site)) return rt.abort()
      const res = await handle(
        new Request(r.url(), {
          method: r.method(),
          headers: r.headers(),
          body: r.postData() || undefined,
        }),
      )
      await rt.fulfill({
        status: res.status,
        headers: Object.fromEntries(res.headers),
        body: await res.text(),
      })
    })
    const snap = async (name) => {
      await p.waitForTimeout(190)
      await p.screenshot({ path: '.checks/web/desk-' + name + width + '.png' })
      assert(await p.locator('#body').evaluate((v) => v.scrollWidth <= v.clientWidth + 1), name)
    }
    const go = async (hash) => p.evaluate((v) => (location.hash = v), hash)
    await p.goto(site + '/?lang=' + lang + '#desk')
    await p.waitForSelector('#topicForm')
    await snap('join')
    if (lang === 'en')
      assert(!/[\u4e00-\u9fff]/.test(await p.innerText('#body')), await p.innerText('#body'))
    await p.fill('[name=places]', 'Minhang')
    await p.click('.desk-chips label:first-child')
    assert(await p.isChecked('.desk-chips input[value=campus]'))
    await p.click('#topicForm [type=submit]')
    await p.waitForSelector('#settings:not([open])')
    const item = {
      ...sample(),
      peer: true,
      watch: true,
      topic: 'campus',
      device: sample().key,
      place: lang === 'en' ? 'Minhang' : '上海 · 闵行',
    }
    item.entry.subject = lang === 'en' ? 'The school clock tower' : '校园钟楼 · 试审样例'
    const { id } = await (await call('submit', item)).json()
    const req = async (action, revision, rest = {}) => {
      const r = await sync({ action, issue: 7, revision, id, ...rest })
      assert(r.ok, action)
      return r.json()
    }
    await req('link', 0)
    await db
      .prepare('UPDATE submissions SET created=? WHERE id=?')
      .bind(Date.now() - 26 * 3600000, id)
      .run()
    await p.click('#refreshDesk')
    await p.waitForSelector('[data-skip]')
    await snap('match')
    await p.click('#dispatchBoard a[href="#review/' + id + '"]')
    await p.waitForSelector('#ballot')
    await p.click('label:has([value=yes]) span')
    await p.fill('[name=reason]', 'A test source verified the location.')
    await p.check('[name=credit]')
    await p.fill('[name=nick]', 'Maple')
    await p.selectOption('[name=advice]', 'date')
    await p.check('[name=familiar]')
    await p.check('[name=independent]')
    await snap('before')
    await p.click('#ballot [type=submit]')
    await p.waitForSelector('#editBallot')
    await req('feedback', 1, {
      command: 91,
      kind: 'request',
      message:
        lang === 'en'
          ? 'Please clarify which year this represents.'
          : '请补充钟楼所在的年代和资料出处。',
    })
    await go('track')
    await p.fill('#tracking [name=key]', item.key)
    await p.click('#tracking button')
    await p.waitForSelector('#replyForm')
    assert(!/A test source|Maple/.test(await p.innerText('#body')))
    await p.fill('#replyForm textarea', 'Campus archive, photograph from 2004.')
    await p.check('#replyForm input[type=checkbox]')
    await p.locator('#replyForm button').scrollIntoViewIfNeeded()
    await snap('reply')
    await p.click('#replyForm button')
    await p.waitForSelector('#progress a[href^="#review/"]')
    assert.equal((await req('panel', 3)).reviews.length, 0)
    await go('desk')
    await p.click('#dispatchBoard a[href="#review/' + id + '"]')
    await p.waitForSelector('#ballot')
    await p.click('label:has([value=yes]) span')
    await p.fill('[name=reason]', 'The campus archive date is confirmed.')
    await p.check('[name=credit]')
    await p.fill('[name=nick]', 'Maple')
    await p.check('[name=independent]')
    await p.click('#ballot [type=submit]')
    await p.waitForSelector('#editBallot')
    for (let i = 0; i < 2; i++)
      assert(
        (
          await call('ballot', {
            action: 'vote',
            id,
            cycle: 2,
            key: sample().key,
            choice: 'yes',
            familiar: true,
            independent: true,
            reason: 'Synthetic local review.',
          })
        ).ok,
      )
    const { version } = await req('panel', 3)
    await req('decision', 3, { version, state: 'published' })
    await p.goto(site + '/?lang=' + lang + '&view=1#work/' + id)
    await p.waitForSelector('#workThanks .dispatch-row')
    await snap('listing')
    await go('people')
    await p.waitForSelector('#peerThanks .dispatch-row')
    assert.match(await p.innerText('#peerThanks'), /Maple/)
    await go('desk')
    await p.click('[data-hide]')
    await p.waitForSelector('[data-hide]', { state: 'detached' })
    assert.deepEqual(await (await call('credits')).json(), [])
    await p.close()
    close()
    console.log('Desk, assignment, revision, live credit and withdrawal OK', width)
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('Errors', errors)
  await b.close()
}

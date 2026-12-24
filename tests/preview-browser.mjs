import { openOffline } from './offline.mjs'
import assert from 'node:assert/strict'
import { displayMs } from '../src/reply-preview.js'

const { browser, page, one, click, shot, answer, finish, widthOK } = await openOffline()
try {
  const field = one('#question')
  const send = async (q) => {
    await field.fill(q)
    await field.press('Enter')
  }
  const count = (sel) => page.locator(sel).count()
  const preview = one('.preview')
  await send('我的邮箱 user@example.com')
  assert.equal(await count('.preview,.mine,.answer'), 0)
  assert.equal(await field.inputValue(), '')
  await page.locator('#toast').waitFor({ state: 'attached' })
  await page.waitForFunction(() => !document.querySelector('#toast.show'))
  // Timestamp DOM changes in the page, without counting Playwright latency.
  await page.evaluate(() => {
    const root = document.querySelector('#messages')
    window.report = {}
    const watcher = new MutationObserver(() => {
      if (root.querySelector('.preview')) window.report.start ??= performance.now()
      if (root.querySelector('.answer')) {
        window.report.ms = performance.now() - window.report.start
        watcher.disconnect()
      }
    })
    watcher.observe(root, { childList: true })
  })
  await send('迪肯大学护理硕士怎么申请')
  await preview.waitFor()
  assert.equal(await count('.answer'), 0)
  assert.ok(await one('#send').isDisabled())
  assert.match(await one('.lookup-line.show').innerText(), /护理/)
  await field.fill('英语要求呢')
  await field.press('Enter')
  assert.equal(await count('.preview'), 1)
  await one('[data-stage="1"].show').waitFor()
  assert.match(await preview.innerText(), /006254G/)
  await one('[data-stage="2"].show').waitFor()
  assert.equal(await count('.answer'), 0)
  await shot('查找过程', preview)
  await answer().waitFor()
  const { ms } = await page.evaluate(() => window.report)
  assert.ok(ms >= displayMs - 90 && ms < displayMs + 1050, 'observed ' + ms + 'ms')
  assert.equal(await field.inputValue(), '英语要求呢')
  await field.press('Enter')
  await click('skipReply')
  assert.match(await answer().innerText(), /没有完整收录/)
  assert.equal(await count('.answer'), 2)
  await send('昆大 5581 学费')
  await click('cancelReply')
  assert.equal(await field.inputValue(), '昆大 5581 学费')
  assert.equal(await count('.answer'), 2)
  await click('new')
  await page.setViewportSize({ width: 320, height: 800 })
  await send('我拒签了，保证再申请成功吗')
  await widthOK(320)
  await one('[data-stage="2"].show').waitFor()
  assert.match(await preview.innerText(), /人工确认/)
  await click('new')
  await send('年学费 5 万澳元，周租 400，总共要准备多少？')
  await click('money')
  await preview.waitFor({ state: 'detached' })
  await click('home')
  await answer().waitFor()
  assert.match(await answer().innerText(), /70,800/)
  assert.equal(await count('.answer'), 1)
  await click('history')
  assert.equal(await count('.record'), 2)
  await click('close')
  await send('澳国立计算硕士')
  await click('history')
  await page.locator('[data-do=resume]').last().click()
  assert.equal(await count('.answer'), 2)
  await page.waitForTimeout(displayMs + 150)
  assert.equal(await count('.answer'), 2)
  await page.reload()
  assert.equal(await count('.answer,.preview'), 0)
  finish('preview', {
    durationMs: ms,
    skip: true,
    privacy: true,
    cancel: true,
    draft: true,
    navigation: true,
  })
  console.log(
    'PASS offline preview, real CRICOS, timing',
    ms,
    'ms, skip/cancel, privacy, typing, navigation and session isolation'
  )
} finally {
  await browser.close()
}

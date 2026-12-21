import assert from 'node:assert/strict'
import { openOffline } from './offline.mjs'
const { browser, page: p, one, click, shot, ask, answer, read, widthOK, finish } = await openOffline()
try {
  const packetReads = () => p.evaluate(() => window.packetReads)
  const count = (n) =>
    p.waitForFunction(
      (expected) =>
        document.querySelector('#dbbar b')?.textContent.replace(/,/g, '') === String(expected),
      n
    )
  const list = () => p.locator('#dbrows article')
  const search = async (q, n) => {
    await one('#dbsearch').fill(q)
    await count(n)
  }
  assert.equal(await packetReads(), 0)
  await p.waitForFunction(() => document.getElementById('model').dataset.render === 'poster')
  const img = await one('#model img').evaluate((el) => [
    el.src.startsWith('data:image/webp;base64,'),
    el.complete,
    el.naturalWidth,
    el.naturalHeight,
  ])
  assert.deepEqual(img, [true, true, 896, 644])
  assert.match(await ask('昆大5581学费'), /60,952/)
  assert.equal(await packetReads(), 0)
  await click('directory')
  await count(24917)
  assert.equal(await packetReads(), 1)
  assert.equal(await list().count(), 12)
  assert.ok(await one('[data-do="dbprev"]').isDisabled())
  const code = await list().first().innerText()
  await click('dbnext')
  assert.notEqual(await list().first().innerText(), code)
  await click('dbprev')
  assert.equal(await list().first().innerText(), code)
  await shot('全澳院校')
  // Multiple events before the debounce interval must leave only the last query.
  await p.evaluate(() => {
    const i = document.getElementById('dbsearch')
    for (const v of ['迪', '迪肯', '迪肯 护理', '迪肯 护理 本科 VIC']) {
      i.value = v
      i.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  await count(6)
  assert.equal(await list().count(), 6)
  assert.ok(
    (await list().allInnerTexts()).every(
      (s) => s.includes('迪肯大学') && s.includes('VIC') && s.includes('本科')
    )
  )
  await shot('跨字段检索')
  await click('dbdetail')
  assert.match(await one('dialog').innerText(), /006227K/)
  await shot('课程登记详情', one('dialog'))
  await click('close')
  for (const i of [0, 1, 2]) await p.locator('[data-do=dbpick]').nth(i).click()
  await click('dbcompare')
  assert.match(await one('dialog').innerText(), /018327G/)
  assert.match(await read('dbexport'), /006227K/)
  await shot('三项课程对比', one('dialog'))
  await click('close')
  await click('dbclear')
  await search('火星大学不存在专业XYZ', 0)
  assert.ok(await one('.nomatch').isVisible())
  await one('.nomatch [data-do=dbreset]').click()
  await count(24917)
  await search('0100139', 1)
  assert.match(await list().first().innerText(), /Business Analytics/)
  await click('dbreset')
  await one('[data-do=field][data-v="02"]').click()
  await one('#dblevel').selectOption('硕士')
  await count(374)
  assert.ok((await one('#dbfine').locator('option').count()) > 5)
  await one('#dbfine').selectOption('020119')
  assert.match(await list().first().innerText(), /Intelligence|Learning/i)
  await click('dbreset')
  await one('[data-do=dbmode][data-v=provider]').click()
  await count(1543)
  await search('悉尼科技大学', 1)
  assert.match(await list().first().innerText(), /00099F/)
  await click('dbschool')
  await one('#dbsearch').fill('计算机')
  await count(11)
  await one('#dbsearch').fill('无需执行的查询')
  await click('home')
  assert.match(await ask('迪肯大学护理硕士'), /迪肯大学/)
  await shot('护理问答', answer())
  assert.match(await ask('英语要求呢'), /没有完整收录/)
  assert.match(await ask('第一个项目的学费呢'), /未入库|尚未|核对/)
  await answer().locator('[data-do=explain]').click()
  assert.match(await one('dialog').innerText(), /P6.*directory\.registry/)
  await shot('回答依据', one('dialog'))
  await click('close')
  await answer().locator('[data-do=openDirectory]').click()
  await count(1)
  assert.equal(await packetReads(), 1)
  await click('dbreset')
  const widths = [320, 390, 820, 1024, 1280]
  for (const width of widths) {
    await p.setViewportSize({ width, height: 850 })
    await widthOK(width)
    await click('dbdetail')
    await widthOK(width)
    await click('close')
  }
  await p.setViewportSize({ width: 390, height: 860 })
  await search('QUT engineering', 39)
  await shot('全澳院校手机')
  await widthOK(390)
  await p.reload()
  assert.equal(await packetReads(), 0)
  assert.equal(await p.locator('.answer').count(), 0)
  finish('national', {
    courses: 24917,
    institutions: 1543,
    firstReads: 0,
    repeatedReads: 1,
    widths,
    fallback: img,
    queries: { deakin: 6, numeric: 1, itMasters: 374, uts: 11, qutEngineering: 39 },
  })
  console.log('PASS CRICOS single lazy read, 24,917 courses / 1,543 providers, 12-card pagination')
  console.log('PASS mixed filters, empty state, code lookup, compare/export, follow-up and trace')
  console.log('PASS offline WebP, five viewports, refresh reset, HTTP requests 0, errors 0')
} finally {
  await browser.close()
}

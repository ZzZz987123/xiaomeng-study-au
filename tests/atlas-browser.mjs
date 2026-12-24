import assert from 'node:assert/strict'
import { openOffline } from './offline.mjs'
import { regionNames, findRows } from '../src/registry.js'

async function exercise(gl) {
  const { browser, page: p, one, click, shot, widthOK, finish } = await openOffline({ gl })
  const waitForView = () =>
    one('#mapWorld[data-render="' + (gl ? 'three' : 'flat') + '"]').waitFor()
  try {
    const region = one('#mapRegion'),
      level = one('#mapLevel'),
      query = one('#mapSearch'),
      field = one('#mapField')
    const count = async (n) =>
      assert.equal((await one('.map-stats strong').innerText()).replaceAll(',', ''), String(n))
    await one('.atlas-start').click()
    await waitForView()
    assert.equal(await p.locator('.pin').count(), 8)
    assert.equal(await p.locator('#mapField option').count(), 440)
    await count(24917)
    // A click on land away from labels should work with raycasting and SVG.
    const rect = await one('#mapWorld').boundingBox()
    await p.mouse.click(rect.x + 0.34 * rect.width, rect.y + 0.51 * rect.height)
    assert.equal(await region.inputValue(), 'WA')
    await query.fill('Nursing')
    assert.equal(await field.inputValue(), '0603')
    await level.selectOption('硕士')
    await p.mouse.move(0, 0)
    for (const code of Object.keys(regionNames)) {
      await one('.pin-' + code).click()
      assert.equal(await region.inputValue(), code)
      await count(findRows({ key: '0603', level: '硕士', region: code }).length)
    }
    await one('.pin-VIC').press('Enter')
    await count(12)
    await p.mouse.move(1, 1)
    await one('.atlas-title').click()
    if (gl) await shot('地图选校')
    await one('#mapOpen').click()
    assert.equal(await one('#dblevel').inputValue(), '硕士')
    assert.equal(await one('#dbregion').inputValue(), 'VIC')
    assert.equal(await one('#dbfine').inputValue(), '0603')
    assert.equal(await p.locator('.dbcard').count(), 12)
    await click('atlas')
    await waitForView()
    await one('[data-school]').click()
    assert.match(await one('#dbbar').innerText(), /匹配 4 条/)
    await click('atlas')
    await query.fill('没有这个学科')
    assert.ok(await one('#mapEmpty').isVisible())
    assert.ok(await field.isDisabled())
    await one('#mapReset').click()
    await count(24917)
    await field.selectOption('01')
    await level.selectOption('博士')
    await region.selectOption('NT')
    await count(0)
    assert.ok(await one('#mapBroaden').isVisible())
    await one('#mapBroaden').click()
    await query.fill('护理')
    await level.selectOption('硕士')
    await region.selectOption('VIC')
    for (const w of [1440, 1080, 1024, 960, 820, 700, 681, 570, 390, 360, 320]) {
      await p.setViewportSize({ width: w, height: 850 })
      await widthOK(w)
      if (w === 390 && gl) {
        await p.evaluate(() => {
          document.activeElement.blur()
          window.scrollTo(0, 0)
        })
        await p.screenshot({
          path: (process.argv[3] || 'work/evidence') + '/地图手机.png',
          fullPage: true,
        })
      }
      if (w === 320) {
        for (const k of ['ACT', 'TAS', 'NSW', 'VIC']) {
          await one('.pin-' + k).click()
          assert.equal(await region.inputValue(), k)
        }
      }
    }
    await p.setViewportSize({ width: 1366, height: 910 })
    if (gl) {
      await p.evaluate(() =>
        document
          .querySelector('#mapWorld canvas')
          .getContext('webgl2')
          .getExtension('WEBGL_lose_context')
          .loseContext()
      )
      await one('#mapWorld[data-fallback="context-lost"][data-render="flat"]').waitFor()
      await one('.pin-ACT').click()
      assert.equal(await region.inputValue(), 'ACT')
    } else await shot('地图静态回退')
    await click('home')
    await one('#question').fill('护理硕士有哪些学校？')
    await one('#send').click()
    await click('skipReply')
    await click('answerAtlas')
    assert.equal(await field.inputValue(), '0603')
    assert.equal(await level.inputValue(), '硕士')
    assert.equal(await p.evaluate(() => window.packetReads), 1)
    finish(gl ? 'atlas-3d' : 'atlas-flat', {
      regions: 8,
      widths: 11,
      rayOrPath: true,
      fallback: true,
      match: 12,
    })
    console.log(
      'PASS atlas',
      gl ? 'three and context loss' : 'flat',
      '8 regions, filters, transfer, zero results, 11 widths, regional navigation and local search'
    )
  } finally {
    await browser.close()
  }
}
await exercise(true)
await exercise(false)

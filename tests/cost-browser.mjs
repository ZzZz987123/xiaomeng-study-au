import assert from 'node:assert/strict'
import { openOffline } from './offline.mjs'

for (const gl of [true, false]) {
  const { browser, page: p, one, click, shot, widthOK, finish, read } = await openOffline({ gl })
  const fill = (key, val) => one('[name=' + key + ']').fill(String(val))
  const title = () => one('.cost-summary strong').innerText()
  const ask = async (q) => {
    await one('#question').fill(q)
    await one('#send').click()
    await click('skipReply')
    await p.locator('[data-do=estimate]').last().click()
  }
  try {
    await click('money')
    await one('#ring[data-render="' + (gl ? 'three' : 'flat') + '"]').waitFor()
    assert.equal(await title(), 'A$ 87,500')
    const canvas = one('#ring canvas')
    const rect = await one('#ring').boundingBox()
    await p.mouse.click(rect.x + rect.width * 0.82, rect.y + rect.height * 0.5)
    assert.equal(await one('.chart-legend button').getAttribute('aria-pressed'), 'true')
    await p.mouse.move(0, 0)
    await fill('tuition', 80000)
    assert.equal(await title(), 'A$ 117,500')
    await click('home')
    await ask('昆大 5581 学费')
    assert.equal(await one('#schoolFee').inputValue(), 'uq')
    assert.equal(await title(), 'A$ 98,452')
    assert.equal(await one('[data-origin=tuition]').innerText(), '院校参考')
    assert.equal(await one('[data-origin=living]').innerText(), '示例')
    await one('.chart-legend button:nth-child(2)').press('Enter')
    assert.equal(await one('.ring-text b').innerText(), '21.1%')
    await fill('rent', 450)
    assert.equal(await title(), 'A$ 101,052')
    assert.equal(await one('[data-origin=rent]').innerText(), '手动')
    if (gl) await shot('交互预算')
    const exportText = await read('saveMoney')
    for (const word of ['101,052', '院校参考', '手动', '示例', '23,400', '5581'])
      assert.ok(exportText.includes(word), word)
    await fill('weeks', 53.5)
    assert.ok(await one('[data-do=saveMoney]').isDisabled())
    assert.ok(await one('.cost-data').isHidden())
    await fill('weeks', 52)
    await fill('tuition', 0)
    assert.equal(await one('#schoolFee').inputValue(), '')
    for (const key of ['rent', 'living', 'other']) await fill(key, 0)
    assert.equal(await title(), 'A$ 0')
    assert.ok(await one('.chart-area').isHidden())
    await fill('other', 0.01)
    assert.equal(await title(), 'A$ 0.01')
    assert.equal(await one('.chart-legend button:last-child small').innerText(), '100%')
    await fill('tuition', 500000)
    assert.equal(await one('.chart-legend button:last-child small').innerText(), '<0.1%')
    await click('resetMoney')
    assert.equal(await title(), 'A$ 87,500')
    await click('home')
    await click('new')
    await ask('一年学费5万，周租400，总共要准备多少？')
    assert.equal(await one('[data-origin=rent]').innerText(), '对话试算')
    assert.equal(await one('[data-origin=other]').innerText(), '示例')
    if (gl) {
      await one('#ring[data-render=three]').waitFor()
      await canvas.evaluate((el) =>
        el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
      )
      await one('#ring[data-fallback="context-lost"]').waitFor()
      await fill('tuition', 40000)
      assert.equal(await title(), 'A$ 77,500')
    } else await shot('预算静态回退')
    for (const width of [320, 361, 375, 390, 680, 760, 850, 851, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 })
      await widthOK(width)
    }
    for (let i = 0; i < 3; i++) {
      await click('atlas')
      await click('money')
    }
    assert.equal(await p.locator('#tools canvas').count(), gl ? 1 : 0)
    await click('home')
    assert.equal(await p.locator('#tools canvas').count(), 0)
    finish(gl ? 'cost-3d' : 'cost-flat', {
      course: 'uq',
      initial: 87500,
      withFee: 98452,
      customRent: 101052,
      zero: true,
      contextLoss: gl,
      viewports: 10,
    })
    console.log(
      'PASS budget',
      gl ? 'three and loss' : 'flat',
      'graph hit, category lock, provenance, costs, replay, valid exports, ten widths and cleanup'
    )
  } finally {
    await browser.close()
  }
}

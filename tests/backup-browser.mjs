import assert from 'node:assert/strict'
import { openOffline } from './offline.mjs'
const { browser, page: p, one, click, ask, read, shot, widthOK, finish } = await openOffline()
const upload = async (cmd, body, name = '小梦.json') => {
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click(cmd)])
  await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) })
}
const toast = async (token) =>
  p.waitForFunction(
    (msg) => document.querySelector('#toast.show')?.textContent.includes(msg),
    token
  )
const answers = () => p.locator('.answer').allInnerTexts()
const checkStorage = async () => {
  const data = await p.evaluate(async () => [
    localStorage.length,
    sessionStorage.length,
    (await indexedDB.databases()).length,
  ])
  assert.deepEqual(data, [0, 0, 0])
}
try {
  await click('history')
  assert.ok(await one('[data-do=sessionJSON]').isDisabled())
  await click('close')
  await one('#question').fill('  ')
  await one('#question').press('Enter')
  await toast('请先输入')
  assert.deepEqual(await answers(), [])
  await click('profile')
  assert.equal(await p.locator('#p-school option').count(), 1544)
  assert.equal(await p.locator('#p-track option').count(), 442)
  await one('#find-school').fill('迪肯')
  await one('#p-school').selectOption('00113B')
  await one('#find-track').fill('护理')
  await one('#p-track').selectOption('0603')
  await one('#p-level').selectOption('本科')
  await one('#p-region').selectOption('VIC')
  await shot('咨询背景', one('dialog'))
  await click('setProfile')
  assert.match(await ask('请根据我的背景推荐学校'), /匹配 6 条/)
  assert.match(await ask('第一个项目的学费呢？'), /尚未入库|不能把|没有完整/)
  await click('profile')
  await click('clearProfile')
  await ask('改成昆大 5522')
  await ask('英语要求呢')
  const previous = await answers()
  await click('history')
  const historyText = await read('sessionJSON')
  const saved = JSON.parse(historyText)
  assert.equal(saved.items[0].turns.length, 4)
  assert.ok(!/https:|trace|draft|references/.test(historyText))
  await shot('会话备份', one('dialog'))
  await click('close')
  await click('check')
  const boxes = p.locator('.todo input')
  for (const i of [0, 4, 10]) await boxes.nth(i).check()
  const checkText = await read('checkJSON')
  assert.deepEqual(JSON.parse(checkText).items, ['00', '11', '23'])
  await shot('清单备份')
  await checkStorage()
  await p.reload()
  await click('history')
  assert.equal(await p.locator('.record').count(), 0)
  await upload('sessionRestore', historyText)
  await one('[data-do=confirmRestore]').waitFor()
  await shot('恢复确认', one('dialog'))
  await click('close')
  await click('history')
  assert.equal(await p.locator('.record').count(), 0)
  await upload('sessionRestore', historyText)
  await click('confirmRestore')
  assert.deepEqual(await answers(), previous)
  await click('history')
  await upload('sessionRestore', historyText)
  await toast('无需重复')
  assert.equal(await p.locator('.record').count(), 1)
  const unsafe = JSON.parse(historyText)
  unsafe.items[0].turns[0].q = '<img src=x onerror=window.__unsafe=1>'
  await upload('sessionRestore', JSON.stringify(unsafe))
  await toast('标签')
  assert.equal(await p.evaluate(() => window.__unsafe), undefined)
  await upload('sessionRestore', checkText)
  await toast('两种备份')
  await upload('sessionRestore', 'not valid')
  await toast('不是完整')
  await upload('sessionRestore', historyText, 'misnamed.txt')
  await toast('格式')
  await upload('sessionRestore', ' '.repeat(2097153))
  await toast('2 MB')
  unsafe.items[0].turns[0].q = '联系我 13800138000'
  await upload('sessionRestore', JSON.stringify(unsafe))
  await toast('敏感')
  await shot('敏感数据拦截', one('dialog'))
  assert.equal(await p.locator('.record').count(), 1)
  await click('close')
  assert.deepEqual(await answers(), previous)
  assert.match(await ask('学费呢'), /5522/)
  await click('check')
  assert.equal(await p.locator('.todo input:checked').count(), 0)
  await boxes.nth(8).check()
  await upload('checkRestore', checkText)
  await click('close')
  assert.equal(await p.locator('.todo input:checked').count(), 1)
  await upload('checkRestore', checkText)
  await click('confirmRestore')
  assert.equal(await p.locator('.todo input:checked').count(), 3)
  assert.ok(!(await boxes.nth(8).isChecked()))
  await upload('checkRestore', checkText.replace('"00"', '"xx"'))
  await toast('未知')
  assert.equal(await p.locator('.todo input:checked').count(), 3)
  await checkStorage()
  await click('money')
  await one('input[name=weeks]').fill('53.5')
  assert.equal(await one('input[name=weeks]').getAttribute('aria-invalid'), 'true')
  assert.match(await one('#result').innerText(), /整数/)
  assert.ok(await one('[data-do=saveMoney]').isDisabled())
  await click('resetMoney')
  assert.ok(await one('[data-do=saveMoney]').isEnabled())
  for (const width of [320, 390, 820]) {
    await p.setViewportSize({ width, height: 810 })
    await click('check')
    await widthOK(width)
    await click('history')
    await widthOK(width)
    await click('close')
    await click('home')
    await click('profile')
    await widthOK(width)
    await click('close')
  }
  await p.reload()
  await p.evaluate(() => {
    const button = document.querySelector('[data-do=example]')
    button.click()
    button.click()
  })
  assert.equal(await p.locator('.preview').count(), 1)
  assert.equal(await p.locator('.answer').count(), 0)
  await p.locator('.answer').waitFor()
  assert.equal(await p.locator('.answer').count(), 1)
  await checkStorage()
  await p.reload()
  await click('history')
  assert.equal(await p.locator('.record').count(), 0)
  await click('close')
  await click('check')
  assert.equal(await p.locator('.todo input:checked').count(), 0)
  finish('backup', {
    turns: 4,
    checklist: 3,
    restoredAnswersEqual: true,
    duplicatesSkipped: true,
    failuresAtomic: true,
    noStorageWrites: true,
  })
  console.log(
    'PASS JSON: multi-turn replay, changed profile, checklist restore, cancelled preview and dedup'
  )
  console.log('PASS schema, size, file, privacy, HTML rejection without losing current page')
  console.log(
    'PASS empty/repeated submit, boundary recovery, no local/session/IndexedDB writes, reload clears all'
  )
} finally {
  await browser.close()
}

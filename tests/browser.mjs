import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright')
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import cases from './cases.json' with { type: 'json' }
import { sources } from '../src/knowledge.js'
const target = process.argv[2] || 'dist/小梦.html'
const root = process.argv[3] || 'work/evidence'
const path = pathToFileURL(target).href
const steps = []
const mark = (s) => {
  console.log('PASS', s)
  steps.push(s)
}
fs.mkdirSync(root, { recursive: true })
const requests = [],
  errors = []
async function setup(opts = {}) {
  const session = await chromium.launch({
    channel: opts.channel || 'chrome',
    headless: true,
    args: opts.noGL ? ['--disable-webgl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const p = await session.newPage({
    viewport: { width: 1366, height: 910 },
    offline: true,
    acceptDownloads: true,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(6000)
  p.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log(msg.text())
      errors.push(msg.text())
    }
  })
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await p.goto(path)
  return [session, p]
}
async function run() {
  const [session, p] = await setup()
  try {
    const one = (sel) => p.locator(sel).first()
    const action = (cmd) => one('[data-do="' + cmd + '"]')
    const click = (cmd) => action(cmd).click()
    const live = () => p.locator('.answer').last()
    const capture = async (name, loc) => {
      const o = { path: root + '/' + name + '.png', animations: 'disabled' }
      if (loc) await loc.screenshot(o)
      else await p.screenshot(o)
    }
    const send = async (text) => {
      const count = await p.locator('.answer').count()
      await one('#question').fill(text)
      await one('#question').press('Enter')
      await p.locator('.answer').nth(count).waitFor()
    }
    await p.locator('#model[data-render]').waitFor()
    assert.equal(await one('#model').getAttribute('data-render'), 'three')
    assert.equal(await p.locator('#guides button').count(), 4)
    await capture('01-首页')
    await one('#model').click()
    mark('Chrome file:// 断网加载，Three.js 画布与四条引导')
    await click('catalog')
    assert.equal(await p.locator('.program').count(), 17)
    await one('#search').fill('5581')
    assert.equal(await p.locator('.program').count(), 1)
    await one('#search').fill('')
    await one('[data-do=pick][data-v=uq]').click()
    await one('[data-do=pick][data-v=moh]').click()
    await capture('02-院校库')
    await p.setViewportSize({ width: 1366, height: 1270 })
    await click('compare')
    assert.match(await one('dialog table').innerText(), /C6001/)
    await capture('03-项目对比', one('dialog'))
    await click('close')
    await p.setViewportSize({ width: 1366, height: 910 })
    await click('resetPick')
    mark('17 个项目检索、双选与对比')
    await click('money')
    assert.match(await one('#result').innerText(), /87,500/)
    await one('#schoolFee').selectOption('uq')
    assert.match(await one('#result').innerText(), /98,452/)
    await capture('04-预算计算')
    await one('[name=rent]').fill('-1')
    assert.ok(await action('saveMoney').isDisabled())
    await one('[name=rent]').fill('450')
    assert.match(await one('#result').innerText(), /101,052/)
    const readDownload = async (cmd) => {
      const [d] = await Promise.all([p.waitForEvent('download'), click(cmd)])
      return fs.readFileSync(await d.path(), 'utf8')
    }
    assert.match(await readDownload('saveMoney'), /101,052/)
    mark('学费引用、负数拦截、周租重算和导出')
    await click('check')
    for (const el of (await p.locator('.todo input').all()).slice(0, 4)) await el.check()
    await capture('05-申请清单')
    assert.equal((await readDownload('saveCheck')).split('☑').length - 1, 4)
    await click('home')
    await click('profile')
    await one('#p-track').selectOption('计算机')
    await one('#p-school').selectOption('昆士兰大学')
    await one('#p-background').selectOption('计算机相关')
    await click('setProfile')
    await send('入学条件呢？')
    assert.match(await live().innerText(), /5522/)
    await one('.chatbar [data-do=home]').click()
    assert.ok(await one('.hero').isVisible())
    await click('history')
    await click('resume')
    assert.match(await live().innerText(), /5581/)
    await click('new')
    await click('picker')
    await click('doCompare')
    assert.match(await one('dialog table').innerText(), /5581/)
    await p.keyboard.press('Escape')
    mark('清单导出、背景继承、返回首页、重新打开对话、对比快捷入口')
    const results = []
    for (const row of cases) {
      if (row.id % 5 === 0) console.log('checking Q' + row.id)
      if (!row.prev && (await one('#conversation').isVisible())) await click('new')
      const idx = [4, 11, 21, 13].indexOf(row.id)
      if (idx >= 0) {
        await p.locator('#guides button').nth(idx).click()
        await live().waitFor()
      } else await send(row.q)
      const text = await live().innerText()
      assert.equal(await p.locator('.mine').last().innerText(), row.q)
      const urls = await live()
        .locator('a')
        .evaluateAll((links) => links.map((el) => el.getAttribute('href')))
      for (const t of row.include)
        assert.ok(text.includes(t), row.id + ' - ' + t + ' - ' + text.slice(0, 85))
      for (const key of row.refs) assert.ok(urls.includes(sources[key][1]), row.id + ' - ' + key)
      results.push({ id: row.id, question: row.q, text, urls })
      const shot = p.locator('.turn').last()
      await capture('Q' + String(row.id).padStart(2, '0'), shot)
      if (row.id === 4) {
        await capture('06-对话界面')
        await live().locator('[data-do=explain]').click()
        await capture('07-回答依据', one('#modal'))
        await click('close')
      }
      if (row.id === 18) {
        await live().locator('[data-do=referral]').click()
        await capture('08-人工核实', one('#modal'))
        assert.match(await readDownload('saveBrief'), /内政部/)
        await click('close')
      }
    }
    fs.writeFileSync('work/browserQA.json', JSON.stringify(results, null, 2))
    mark('30 条真实浏览器问答、全部引导、来源地址、人工草稿与截图')
    assert.match(await readDownload('export'), /C6001/)
    await click('new')
    await send('我本科在 <img src=x onerror=alert(1)>，怎么转 IT？')
    assert.equal(await p.locator('.mine img').count(), 0)
    await click('new')
    await one('#question').fill('我的邮箱 user@example.com')
    await one('#question').press('Enter')
    assert.equal(await p.locator('.answer').count(), 0)
    await one('#question').fill('')
    await p.reload()
    await click('history')
    assert.match(await one('dialog').innerText(), /暂无记录/)
    await click('close')
    mark('会话导出、输入转义、隐私拦截与刷新清空')
    for (const [width, height] of [
      [1280, 720],
      [1024, 768],
      [820, 980],
      [390, 844],
      [320, 750],
    ]) {
      await p.setViewportSize({ width, height })
      await p.reload()
      const noOverflow = async () =>
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          String(width) + ' overflow'
        )
      await noOverflow()
      if (width === 390) await capture('09-移动端')
      await click('catalog')
      await noOverflow()
      await click('money')
      await noOverflow()
      await click('check')
      await noOverflow()
      await click('home')
      await send('昆大申请条件')
      await noOverflow()
    }
    mark('320、390、820、1024 与 1280 像素宽度主页面无横向溢出')
  } finally {
    await session.close()
  }
  const [second, b] = await setup({ channel: 'chrome', noGL: true })
  try {
    await b.locator('#model[data-render]').waitFor()
    assert.equal(await b.locator('#model').getAttribute('data-render'), 'poster')
    await b.locator('#guides button').nth(1).click()
    await b.locator('.answer').waitFor()
    assert.match(await b.locator('.answer').innerText(), /70,800/)
    mark('Chrome 禁用 WebGL，内置备用画面及预算问答可用')
  } finally {
    await second.close()
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  mark('断网运行期间自动 HTTP 请求 0 次，未捕获页面异常')
  fs.writeFileSync(
    'work/browser.json',
    JSON.stringify({ time: new Date().toISOString(), steps, requests, errors }, null, 2)
  )
}
await run()

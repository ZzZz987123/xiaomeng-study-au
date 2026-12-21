import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright')
const base = process.argv[3] || 'work/evidence'
fs.mkdirSync(base, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const errors = [],
  requests = []
async function sample(file, current) {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1366, height: 910 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(7500)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await page.addInitScript((testIdle) => {
    if (testIdle)
      window.requestIdleCallback = (fn) => {
        window.activateModel = fn
        return 1
      }
    window.framesDrawn = []
    const proto = WebGL2RenderingContext.prototype
    const clear = proto.clear
    proto.clear = function (...args) {
      window.framesDrawn.push({ triangles: 0, calls: 0 })
      return clear.apply(this, args)
    }
    for (const name of ['drawElements', 'drawArrays']) {
      const draw = proto[name]
      proto[name] = function (...args) {
        const frame = window.framesDrawn.at(-1)
        if (frame && args[0] === this.TRIANGLES) {
          frame.calls++
          frame.triangles += (name === 'drawElements' ? args[1] : args[2]) / 3
        }
        return draw.apply(this, args)
      }
    }
  }, current)
  await page.goto(pathToFileURL(file).href)
  if (current) {
    assert.ok(await page.locator('#model img').isVisible())
    assert.equal(await page.locator('#model').getAttribute('data-render'), null)
    await page.locator('#question').fill('准备咨询')
    await page.screenshot({ path: base + '/考拉静态首屏.png' })
    await page.evaluate(() => window.activateModel())
  }
  await page.locator('#model[data-render="three"]').waitFor()
  const counts = await page.evaluate(() => window.framesDrawn.filter((x) => x.calls).at(-1))
  assert.ok(counts?.triangles > 10000)
  if (current) {
    assert.equal(await page.locator('#question').inputValue(), '准备咨询')
    await page.locator('#model').click()
    await page.screenshot({ path: base + '/考拉三维渲染.png' })
    const lost = await page.evaluate(() => {
      const gl = document.querySelector('#model canvas').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_lose_context')
      if (!ext) return false
      ext.loseContext()
      return true
    })
    assert.ok(lost, 'Chrome WebGL loss extension')
    await page.locator('#model[data-render="poster"]').waitFor()
    assert.ok(await page.locator('#model img').isVisible())
    await page.locator('#question').fill('昆大5581学费')
    await page.locator('#send').click()
    await page.locator('.answer').waitFor()
    assert.match(await page.locator('.answer').innerText(), /60,952/)
  }
  await page.close()
  return counts
}
try {
  const before = process.argv[4] ? await sample(process.argv[4], false) : null
  const after = await sample(process.argv[2] || 'dist/小梦.html', true)
  if (before) assert.ok(after.triangles < before.triangles)
  const result = {
    chrome: browser.version(),
    before,
    after,
    idleVerified: true,
    contextLossVerified: true,
    requests,
    errors,
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log(JSON.stringify(result))
  fs.writeFileSync(base + '/geometry.json', JSON.stringify(result, null, 2))
} finally {
  await browser.close()
}

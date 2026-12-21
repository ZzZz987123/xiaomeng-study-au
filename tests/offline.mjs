import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)(process.env.PW_PATH || 'playwright')

export async function openOffline(options = {}) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: options.gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 910 },
      offline: true,
      acceptDownloads: true,
      reducedMotion: 'reduce',
    })
    const errors = [],
      requests = []
    page.setDefaultTimeout(6500)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url())
    })
    await page.addInitScript(() => {
      const get = document.getElementById.bind(document)
      window.packetReads = 0
      document.getElementById = (id) => {
        if (id === 'cricos-gz') window.packetReads++
        return get(id)
      }
    })
    const base = process.argv[3] || 'work/evidence'
    fs.mkdirSync(base, { recursive: true })
    await page.goto(pathToFileURL(process.argv[2] || 'dist/小梦.html').href)
    const one = (sel) => page.locator(sel).first()
    const click = (cmd) => one('[data-do="' + cmd + '"]:visible').click()
    const shot = async (name, loc = page) =>
      loc.screenshot({ path: base + '/' + name + '.png', animations: 'disabled' })
    const answer = () => page.locator('.answer').last()
    const ask = async (q) => {
      const n = await page.locator('.answer').count()
      await one('#question').fill(q)
      await one('#send').click()
      await page.locator('.answer').nth(n).waitFor()
      return answer().innerText()
    }
    const read = async (cmd) => {
      const [d] = await Promise.all([page.waitForEvent('download'), click(cmd)])
      return fs.readFileSync(await d.path(), 'utf8').replace(/^\ufeff/, '')
    }
    const widthOK = async (width) => {
      const result = await page.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
      }))
      assert.ok(
        result.document <= result.viewport + 1,
        'Overflow at ' + width + 'px: ' + result.document
      )
    }
    const finish = (name, stats) => {
      assert.deepEqual(errors, [])
      assert.deepEqual(requests, [])
      fs.writeFileSync(
        base + '/' + name + '.json',
        JSON.stringify(
          { date: new Date().toISOString(), chrome: browser.version(), errors, requests, ...stats },
          null,
          2
        )
      )
    }
    return { browser, page, one, click, shot, ask, answer, read, widthOK, finish }
  } catch (error) {
    await browser.close()
    throw error
  }
}

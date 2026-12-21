import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { allRows, findRows } from '../src/registry.js'

const native = fs.existsSync(new URL('../src/engine.js', import.meta.url))
const dispatch = native
  ? (await import('../src/engine.js')).askSync
  : (await import('../src/agent.js')).ask
const cases = {
  firstUnzipMs: () => allRows(),
  findTextMs: () => findRows({ text: 'engineering', level: '硕士' }),
  findKeyMs: () => findRows({ key: '02', level: '硕士' }),
  askDirectoryMs: () => dispatch('悉大护理硕士'),
  askCatalogMs: () => dispatch('昆大5581学费'),
  askCompareMs: () => dispatch('非计算机本科，昆大和蒙纳士的 IT 硕士怎么选？'),
}
function verify(k, value) {
  if (k === 'firstUnzipMs') assert.equal(value.length, 24917)
  if (k === 'findTextMs') assert.equal(value.length, 325)
  if (k === 'findKeyMs') assert.equal(value.length, 374)
  if (k === 'askDirectoryMs') assert.ok(value.directory?.shown.length && value.title.includes('护理'))
  if (k === 'askCatalogMs') assert.match(value.lead, /60,952/)
  if (k === 'askCompareMs') assert.match(value.title, /对比/)
}
const stats = (a) => {
  const v = [...a].sort((l, r) => l - r),
    pct = (p) => +v[Math.ceil(v.length * p) - 1].toFixed(5)
  return {
    n: v.length,
    p50: pct(0.5),
    p95: pct(0.95),
    mean: +(v.reduce((t, x) => t + x, 0) / v.length).toFixed(5),
  }
}
async function sample(key) {
  const t = performance.now()
  const ans = cases[key]()
  const obj = ans instanceof Promise ? await ans : ans
  const delta = performance.now() - t
  verify(key, obj)
  return delta
}
if (process.argv[2] === '--sample') {
  const key = process.argv[3]
  const d = await sample(key)
  process.stdout.write(JSON.stringify(d))
} else {
  const name = process.argv[2] || 'latest'
  assert.match(name, /^[a-zA-Z0-9-]+$/)
  const file = fileURLToPath(import.meta.url),
    cold = {},
    hot = {}
  const labels = Object.keys(cases),
    timings = { cold: {}, hot: {} }
  // Each cold load has a new Node VM. Module import and process start are excluded.
  for (const k of ['firstUnzipMs', 'askDirectoryMs', 'askCatalogMs', 'askCompareMs']) {
    const a = Array.from({ length: 5 }, () =>
      JSON.parse(
        execFileSync(process.execPath, [file, '--sample', k], { encoding: 'utf8', windowsHide: true })
      )
    )
    cold[k] = stats(a)
    timings.cold[k] = a
  }
  await sample('firstUnzipMs')
  const qs = labels.slice(1)
  for (const k of qs) timings.hot[k] = []
  for (let n = -20; n < 150; n++) {
    for (let i = 0; i < qs.length; i++) {
      const key = qs[(i + n + 20) % qs.length]
      const ms = await sample(key)
      if (n >= 0) timings.hot[key].push(ms)
    }
  }
  for (const k of qs) hot[k] = stats(timings.hot[k])
  const report = {
    name,
    native,
    version: process.version,
    date: new Date().toISOString(),
    cold,
    hot,
    timings,
  }
  fs.mkdirSync('work/v3', { recursive: true })
  fs.writeFileSync('work/v3/' + name + '-benchmark.json', JSON.stringify(report, null, 2))
  for (const k of labels)
    console.log(
      k,
      'cold p50:',
      cold[k]?.p50 ?? '-',
      'warm p50:',
      hot[k]?.p50 ?? '-',
      'p95:',
      hot[k]?.p95 ?? '-'
    )
}

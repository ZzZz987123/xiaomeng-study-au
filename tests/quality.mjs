import assert from 'node:assert/strict'
import fs from 'node:fs'
import { performance } from 'node:perf_hooks'
import { askSync } from '../src/engine.js'
import { sources } from '../src/knowledge.js'
import { allRows, findRows, providerCodes, fieldKeys, meta, getProviders } from '../src/registry.js'
import { checks } from '../src/field-checks.js'
const cases = {},
  examples = [],
  failed = []
const mark = (name, collection, question, validate) => {
  const start = performance.now()
  let count = 0
  for (const [i, obj] of collection.entries()) {
    const q = question(obj),
      a = askSync(q)
    const ok = validate(a, obj, i) && a.refs.every((k) => Object.hasOwn(sources, k))
    const log = {
      name,
      q,
      title: a.title,
      action: a.action,
      rule: a.trace.ruleId,
      found: a.matches,
      shown: a.directory?.shown,
    }
    if (ok) count++
    else failed.push(log)
    if (i === 0 || i === collection.length - 1 || i === Math.floor(collection.length / 2))
      examples.push(log)
  }
  cases[name] = { count, total: collection.length, elapsedMs: +(performance.now() - start).toFixed(1) }
}
const rows = allRows()
mark(
  'CRICOS course → exact card with safe admissions boundary',
  rows,
  (r) => 'CRICOS ' + r[0] + ' 申请条件',
  (a, r) =>
    a.directory?.codes.length === 1 &&
    a.directory.shown.length === 1 &&
    a.directory.shown[0] === r[0] &&
    a.action === 'handoff' &&
    a.matches === 1 &&
    a.details.some((d) => d.includes(r[2]) && d.includes(r[0])) &&
    a.refs.includes('cricos')
)
const counts = providerCodes.map(() => 0)
for (const r of rows) counts[r[1]]++
mark(
  'CRICOS provider → institution and registration count',
  providerCodes,
  (id) => id + ' 有哪些课程？',
  (a, id, i) =>
    a.directory?.ids.length === 1 &&
    a.directory.ids[0] === i &&
    a.matches === counts[i] &&
    a.refs.includes('cricos') &&
    (counts[i] > 0 || a.action === 'handoff')
)
mark(
  'ASCED → discipline filter',
  fieldKeys,
  (k) => 'ASCED ' + k + ' 有哪些专业？',
  (a, k) =>
    a.directory?.key === k && a.matches === findRows({ key: k }).length && a.refs.includes('asced')
)
assert.equal(getProviders().length, meta.providers)
assert.deepEqual(
  Object.keys(checks).sort(),
  fieldKeys.filter((k) => k.length === 4)
)
const report = {
  date: new Date().toISOString(),
  edition: meta.edition,
  checks: cases,
  examples,
  failed: failed.slice(0, 25),
  errors: failed.length,
}
fs.mkdirSync('work/v3', { recursive: true })
fs.writeFileSync('work/v3/coverage.json', JSON.stringify(report, null, 2))
console.log(cases)
console.log('Distinct field guidance:', Object.keys(checks).length, 'failures:', failed.length)
if (failed.length) console.log(failed.slice(0, 4))
assert.equal(failed.length, 0, 'Failed structured question checks recorded in work/v3/coverage.json')

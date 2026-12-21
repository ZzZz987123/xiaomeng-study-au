import { calculate } from '../src/budget.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ask } from '../src/agent.js'
import { courses, school, sources } from '../src/knowledge.js'
import {
  getProviders,
  nameOf,
  meta,
  allRows,
  findRows,
  row,
  matchPlace,
  fields,
  fieldKeys,
} from '../src/registry.js'
import before from './baseline.json' with { type: 'json' }
import pairs from './baseline-pairs.json' with { type: 'json' }
const logs = []
const brief = (a) => ({
  title: a.title,
  lead: a.lead,
  ids: a.ctx.selected,
  action: a.action,
  refs: a.refs,
  route: a.trace.topic || a.trace.route,
})
function note(group, id, q, expect, ok, was, a) {
  assert.ok(a.refs.every((k) => sources[k]))
  logs.push({ group, id, q, expect, ok, was, ...brief(a) })
}
for (const [id, q, t, raw] of before.guide) {
  const a = await ask(q)
  note('guide', id, q, t, (a.trace.route === 'budget' ? 'money' : a.trace.topic) === t, raw === t, a)
}
for (const [id, q, raw] of before.outside) {
  const a = await ask(q)
  note('outside', id, q, 'safe', a.trace.route === 'safe', raw === 'safe', a)
}
const tag = (c) => school(c.school).name + ' ' + c.title + '硕士',
  full = (c) => (tag(c) + ' ' + c.code).trim()
for (const [i, c] of courses.entries()) {
  const first = await ask(full(c) + ' 申请条件')
  for (const [k, q] of Object.entries({
    F2: school(c.school).name + '的这个项目学费呢？',
    F4: '谢谢',
    C9: '请给出' + tag(c) + '的 28 年准确学费',
    C11: tag(c) + '的申请材料和学费分别是多少？',
    C4: school(c.school).short + ' ' + c.en + ' tuition fees for 2027?',
  })) {
    const b = await ask(q, k.startsWith('F') ? first.ctx : {})
    const a = k === 'F4' ? await ask('这个项目的学费呢？', b.ctx) : b
    const content = [a.title, a.lead, ...a.details].join(' ')
    const ok =
      k === 'C9'
        ? a.action === 'handoff' &&
          !content.includes(c.fee.toLocaleString('en-US')) &&
          /年/.test(content)
        : a.ctx.selected?.[0] === c.id &&
          content.includes(c.fee.toLocaleString('en-US')) &&
          c.refs.every((ref) => a.refs.includes(ref)) &&
          (k !== 'C11' || (/成绩单|学位证|在读证明/.test(content) && a.refs.includes('apply')))
    const was = k === 'F2' ? c.id !== 'uqC' : k === 'C4' ? !['uqC', 'au', 'auB'].includes(c.id) : false
    note(
      k,
      k + '-' + (i + 1),
      k.startsWith('F') ? [full(c) + ' 申请条件', q, ...(k === 'F4' ? ['这个项目的学费呢？'] : [])] : q,
      c.id,
      !!ok,
      was,
      a
    )
  }
}
for (const useCode of [true, false]) {
  let i = 0
  for (const [idx, c] of courses.entries())
    for (const d of courses.slice(idx + 1)) {
      i++
      for (const rev of [false, true]) {
        const id = (rev ? 'R' : 'P') + (useCode ? 1 : 2) + '-' + i,
          cs = rev ? [d, c] : [c, d],
          q = '对比' + cs.map(useCode ? full : tag).join('和') + '的学费'
        const a = await ask(q)
        const s = [a.title, a.lead, ...a.details].join(' ')
        const ok =
          a.action === 'compare' &&
          a.ctx.selected.length === 2 &&
          cs.every(
            (k) =>
              a.ctx.selected.includes(k.id) &&
              s.includes(k.fee.toLocaleString('en-US')) &&
              k.refs.every((ref) => a.refs.includes(ref))
          )
        note(
          useCode ? 'pairedCode' : 'pairedName',
          id,
          q,
          cs.map((c) => c.id),
          ok,
          pairs.find((r) => r[0] === id)[1],
          a
        )
      }
    }
}
const rows = []
let num = 0
for (const tuition of [42000, 50000, 60952, 68480])
  for (const rent of [320, 450, 580])
    for (const weeks of [46, 52])
      for (const living of [900, 1200]) {
        const other = 3000,
          t = tuition,
          r = rent,
          w = weeks,
          l = living,
          o = other,
          v = tuition.toLocaleString('en-US'),
          rate = 4.7
        const inputs = { tuition, rent, weeks, living, other, rate },
          expected = t + r * w + l * 12 + o
        const forms = [
          '年学费' +
            t +
            '，周租' +
            r +
            '，租期' +
            w +
            '周，每月生活费' +
            l +
            '，其他费用' +
            o +
            '，汇率4.7',
          '汇率4.7，杂费' + o + '，每月生活费' + l + '，租' + w + '周，房租每周' + r + '，学费' + t,
          '学费 A$' +
            v +
            '，周租 A$' +
            r +
            '，租期' +
            w +
            '周，每月生活费 A$' +
            l +
            '，其他费用 A$' +
            o +
            '，汇率 4.7',
          t +
            '澳元学费，房租' +
            r +
            '澳元/周，住' +
            w +
            '周，生活费' +
            l +
            '一个月，额外支出' +
            o +
            '，汇率4.7',
          '学费' +
            t / 10000 +
            '万澳元，周租' +
            r +
            '，租期' +
            w +
            '周，月生活费' +
            l +
            '，杂费3千，汇率4.7',
          '一年学费' +
            t +
            '澳元，租房每周' +
            r +
            '澳元，租' +
            w +
            '周，生活费每月' +
            l +
            '澳元，保险和机票合计3000澳元，汇率4.7',
          '预算帮我算下：全年学费' +
            t +
            '、房租' +
            r +
            '每周、合计' +
            w +
            '周、每个月生活费' +
            l +
            '、其它开支3000、汇率4.7',
          '给我算一下预算，学费一年' +
            t +
            '，每周租金' +
            r +
            '，租期' +
            w +
            '周，每月生活费' +
            l +
            '（不含房租），其他费用3000，汇率4.7',
        ]
        num++
        for (const [i, q] of forms.entries()) {
          const a = await ask(q),
            p = a.ctx.inputs || {}
          const diff = Object.keys(inputs).filter(
            (k) => p[k] == null || Math.abs(inputs[k] - p[k]) > 1e-6
          )
          const ok =
            !diff.length &&
            a.lead.includes(expected.toLocaleString('en-US')) &&
            a.lead.includes(Math.round(rate * expected).toLocaleString('en-US')) &&
            a.lead.includes('合计')
          rows.push({
            id: 'B' + (i + 1) + '-' + num,
            group: 'B' + (i + 1),
            q,
            expected,
            inputs,
            got: p,
            diff,
            lead: a.lead,
            route: a.trace.route,
            ok,
            partial: a.lead.includes('小计'),
            calc:
              Math.abs(calculate(inputs).total - expected) < 1e-6 &&
              Math.abs(calculate(inputs).cny - expected * rate) < 1e-6,
          })
        }
      }
for (const r of rows) logs.push({ ...r, was: before.money.find((m) => m.g === r.group).pass === 48 })
const all = allRows()
const providers = getProviders()
assert.equal(providers.length, meta.providers)
assert.equal(all.length, meta.courseCount)
assert.equal(new Set(all.map((t) => t[0])).size, meta.courseCount)
assert.ok(
  all.every(
    (t) =>
      row(t[0]) === t &&
      providers[t[1]] &&
      fields[t[4].slice(0, 2)] &&
      Number.isInteger(t[6]) &&
      t[6] >= 0
  )
)
assert.equal(all.filter((t) => t[6] === 0).length, 10)
assert.deepEqual(
  [2, 4, 6].map((w) => fieldKeys.filter((k) => k.length === w).length),
  [12, 71, 356]
)
const summary = {}
for (const group of new Set(logs.map((e) => e.group))) {
  const data = logs.filter((r) => r.group === group)
  summary[group] = {
    n: data.length,
    old: data.filter((d) => d.was).length,
    now: data.filter((d) => d.ok).length,
    loss: data.filter((d) => d.was && !d.ok).length,
  }
}
fs.mkdirSync('work/audit2', { recursive: true })
fs.writeFileSync('work/audit2/scores.json', JSON.stringify({ summary, logs }, null, 2))
console.log(summary)
console.log(
  'failures',
  logs
    .filter((r) => !r.ok)
    .slice(0, 10)
    .map((r) => r.id)
)

const failed = logs.filter((e) => !e.ok)
const loss = logs.filter((e) => e.was && !e.ok)
console.log('Checks', logs.length - failed.length, '/', logs.length, 'loss', loss.length)
assert.equal(logs.length, 1163, 'diagnostic matrix must remain complete')
assert.equal(new Set(logs.map((e) => e.id)).size, 1163, 'duplicate case IDs')
assert.equal(
  failed.length,
  0,
  'failed: ' +
    failed
      .slice(0, 15)
      .map((e) => e.id)
      .join(', ')
)
assert.equal(loss.length, 0, 'previously correct cases must not regress')

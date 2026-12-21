import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshotHash } from '../scripts/pack-registry.mjs'
import { registryLoaded, columns } from '../src/registry-table.js'
import { snapshotDigest } from '../src/registry-data.js'
import { askSync } from '../src/engine.js'
import {
  getPlaces,
  getProviders,
  allRows,
  findRows,
  row,
  providerCodes,
  levelNames,
  studyLevels,
  regionNames,
  meta,
  fields,
  fieldKeys,
  matchPlace,
  detectSubject,
} from '../src/registry.js'
import { searchCourses, searchInstitutions } from '../src/directory-query.js'

test('predefined and private answers never initialise CRICOS', () => {
  assert.equal(registryLoaded(), false)
  for (const q of [
    '你好',
    '昆大5581学费',
    '阿德莱德大学 会计硕士',
    '周租450，每月生活费900',
    '转人工',
    '护照号 E12345678',
  ])
    askSync(q)
  assert.equal(registryLoaded(), false)
  assert.ok(askSync('悉大护理硕士').directory)
  assert.ok(registryLoaded())
  assert.equal(columns(), columns())
})
test('every registered row and provider matches the frozen pre-migration digest', () => {
  const providers = getProviders(),
    data = allRows()
  assert.equal(snapshotDigest, '32b3bafb4ab1d0fa06f50845d6db327bc654d837c5850228b67a08c83fab4f10')
  assert.equal(snapshotHash([providers, data]), snapshotDigest)
  assert.equal(providers.length, 1543)
  assert.equal(data.length, 24917)
  assert.equal(data.filter((r) => r[6] === 0).length, 10)
  assert.equal(data.filter((r) => /^\d{7}$/.test(r[0])).length, 902)
  assert.ok(
    data.every((r) => row(r[0]) === r && r[1] >= 0 && r[1] < providers.length && levelNames[r[3]])
  )
  assert.equal(getPlaces().length, providers.length)
})
test('registration lookups preserve all provider identifiers, zero-course institutions and source order', () => {
  const groups = Map.groupBy(allRows(), (r) => r[1])
  assert.equal(groups.size, meta.activeProviders)
  for (const [i, code] of providerCodes.entries()) {
    assert.deepEqual(matchPlace(code), [i])
    assert.deepEqual(findRows({ ids: [i] }), groups.get(i) || [])
  }
  const all = findRows({ ids: [19, 8, 8, 0, 8] })
  assert.deepEqual(
    all,
    allRows().filter((r) => [0, 8, 19].includes(r[1]))
  )
})
test('all 439 ASCED codes can be addressed. Dual entries and title overlaps are counted once', () => {
  const rows = allRows()
  for (const key of fieldKeys) {
    assert.equal(detectSubject('ASCED ' + key).key, key)
    const result = findRows({ key })
    const set = new Set(result)
    assert.equal(set.size, result.length, key)
    const expected = rows.filter((r) => r[4].startsWith(key) || r[5].startsWith(key))
    assert.ok(
      expected.every((r) => set.has(r)),
      key + ' ' + fields[key][0]
    )
    assert.deepEqual(
      rows.filter((r) => set.has(r)),
      result
    )
  }
})
test('indexed level and region intersections exactly equal a naive scan', () => {
  const rows = allRows()
  for (const [level, ix] of Object.entries(studyLevels))
    for (const region of Object.keys(regionNames)) {
      const expected = rows.filter((r) => ix.includes(r[3]) && r[7].split('/').includes(region))
      assert.deepEqual(findRows({ level, region }), expected, level + ' ' + region)
    }
  assert.equal(findRows({ level: '硕士', text: 'engineering' }).length, 325)
  assert.equal(findRows({ level: '硕士', key: '02' }).length, 374)
})
test('mixed English, Chinese, state, program and numeric identifiers', () => {
  const deakin = searchCourses('迪肯 护理 本科 VIC')
  assert.equal(deakin.length, 6)
  assert.deepEqual(deakin, searchCourses('VIC nursing Deakin bachelor'))
  assert.ok(deakin.every((r) => providerCodes[r[1]] === '00113B' && [7, 10].includes(r[3])))
  assert.equal(searchCourses('迪肯 护理 本科 VIC', { region: 'QLD' }).length, 0)
  assert.equal(searchCourses('悉大护理不存在超级火星').length, 0)
  assert.deepEqual(searchCourses('QUT engineering'), searchCourses('engineering 昆士兰科技大学'))
  assert.equal(searchInstitutions('悉尼科技大学')[0].id, '00099F')
  assert.deepEqual(searchCourses('0100139'), [row('0100139')])
  assert.deepEqual(askSync('0100139 申请条件').ctx.directory.codes, ['0100139'])
  assert.equal(askSync('CRICOS 00098G').trace.route, 'directory')
  assert.ok(
    searchCourses('0603').every(
      (r) => r[4].startsWith('0603') || r[5].startsWith('0603') || /nursing/i.test(r[2])
    )
  )
})
test('provider, course, degree and region filters cannot borrow results', () => {
  const none = providerCodes.findIndex((_, i) => !findRows({ ids: [i] }).length)
  assert.ok(none >= 0)
  assert.equal(searchCourses(providerCodes[none]).length, 0)
  assert.equal(askSync('悉大 CRICOS 0100139').action, 'handoff')
  const known = askSync('悉大护理硕士')
  assert.equal(known.ctx.directory.key, '0603')
  assert.ok(known.ctx.directory.shown.length)
  const d = askSync('第一个项目多少钱？', known.ctx)
  assert.equal(d.action, 'handoff')
  assert.ok(d.refs.includes('cricos'))
  assert.ok(!d.lead.includes('参考学费'))
})

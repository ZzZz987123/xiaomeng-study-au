import test from 'node:test'
import assert from 'node:assert/strict'
import { fieldKeys, findRows, regionNames, studyLevels } from '../src/registry.js'
import { byLocation, leadingProviders, matchingFields } from '../src/locations.js'
import outlines from '../src/australia.json' with { type: 'json' }
import { askSync } from '../src/engine.js'
import { lookupSteps, lookupFacts } from '../src/reply-preview.js'

test('atlas uses the same results as course search in all 439 fields and 10 study groups', () => {
  const scopes = [
    {},
    ...fieldKeys.map((key) => ({ key })),
    ...Object.keys(studyLevels).map((level) => ({ level })),
    { key: '0603', level: '硕士' },
    { key: '020119', level: '博士' },
  ]
  for (const scope of scopes) {
    const bins = byLocation(scope)
    for (const region of Object.keys(bins)) {
      const rows = findRows({ ...scope, region })
      const bin = bins[region]
      assert.equal(bin.count, rows.length)
      assert.equal(bin.schools.size, new Set(rows.map((r) => r[1])).size)
      for (const [id, n] of leadingProviders(bin))
        assert.equal(rows.filter((r) => r[1] === id).length, n)
    }
  }
  const bins = byLocation({})
  assert.equal(bins[''].count, 24917)
  assert.equal(bins[''].schools.size, 1539)
  for (const r of findRows()) assert.equal(r[7].split('/').length, new Set(r[7].split('/')).size)
})
test('atlas identifies all eight regions and resolves fields by Chinese, English and code', () => {
  assert.deepEqual(Object.keys(outlines).sort(), Object.keys(regionNames).sort())
  for (const polys of Object.values(outlines))
    for (const ring of polys) {
      assert.ok(ring.length >= 6 && ring.length % 2 === 0)
      ring.forEach((x, i) => assert.ok(i % 2 ? x < -1000 && x > -4500 : x > 11000 && x < 15500))
    }
  for (const q of ['护理', 'Nursing', '０６０３']) assert.equal(matchingFields(q)[0], '0603')
  assert.equal(matchingFields('IT')[0], '02')
  assert.equal(matchingFields('没有此学科').length, 0)
})
test('preview uses actual evidence and does not echo sensitive data', () => {
  const matched = askSync('迪肯大学护理硕士怎么申请')
  assert.match(lookupFacts(matched).join(' '), /迪肯大学.*护理.*硕士/)
  assert.match(lookupSteps(matched)[1][2], /006254G/)
  assert.match(lookupSteps(askSync('学费5万，周租400'))[0][2], /年学费.*周租/)
  assert.match(lookupSteps(askSync('昆大5581学费'))[1][2], /5581/)
  assert.match(lookupSteps(askSync('我上次拒签了，还能保证下签吗'))[2][2], /人工确认/)
  assert.doesNotMatch(
    JSON.stringify(lookupSteps(askSync('请记住我的邮箱 user@example.com'))),
    /example/
  )
})

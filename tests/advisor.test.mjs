import assert from 'node:assert/strict'
import test from 'node:test'
import { askSync } from '../src/engine.js'
import { guidance } from '../src/coach.js'
import { coreIds, providerCodes, findRows, getProviders, fieldKeys, row } from '../src/registry.js'
import { courses, course, school, sources } from '../src/knowledge.js'
import { checks } from '../src/field-checks.js'

function ask(q, ctx = {}) {
  const a = askSync(q, ctx)
  assert.ok(
    a.refs.every((k) => Object.hasOwn(sources, k)),
    q
  )
  return a
}
const body = (a) => [a.title, a.lead, ...a.details].join(' ')
function notBorrowed(a, q) {
  assert.ok(!a.ctx.selected?.length, q)
  for (const c of courses) assert.ok(!body(a).includes(c.fee.toLocaleString('en-US')), q)
}
test('English prefixes and variants never get a different degree price', () => {
  for (const q of [
    'UQ Master of Business Analytics 2027 tuition fees',
    'Monash Master of Business Administration tuition fees',
    '墨大 Master of Management (Finance) 学费',
    '悉大 Master of Commerce fees',
    '悉尼大学商业管理硕士学费',
    '墨大工商管理硕士的学费',
    '阿德莱德大学专业会计硕士学费',
  ]) {
    const a = ask(q)
    notBorrowed(a, q)
    assert.equal(a.action, 'handoff', q)
  }
  for (const c of courses) {
    const q = school(c.school).short + ' ' + c.en + ' (Specialisation X) tuition fees'
    notBorrowed(ask(q), q)
  }
  assert.equal(ask('UQ Master of Business fees for 2027?').ctx.selected[0], 'uqB')
})
test('program/subject conflicts and an unknown school do not inherit fees', () => {
  for (const q of [
    '昆大 5581 护理硕士学费',
    '昆大9999计算机硕士学费',
    '蒙纳士大学5581学费',
    '火星大学护理本科条件',
    '南澳大学计算机硕士学费',
    'UQ 5581 Master of Business tuition',
    '昆大 5581 计算机科学硕士学费',
  ]) {
    const a = ask(q)
    assert.equal(a.action, 'handoff', q)
    notBorrowed(a, q)
  }
})
test('applicant background is distinct from target level and university', () => {
  for (const q of [
    '悉尼大学信息技术本科怎么申请',
    '墨大商科本科申请条件',
    '昆大计算机专业本科的学费',
  ]) {
    const a = ask(q)
    assert.equal(a.directory.level, '本科')
    notBorrowed(a, q)
  }
  assert.equal(ask('墨大商科博士申请条件').directory.level, '博士')
  assert.equal(ask('昆大5581本科专业为计算机可以申吗').ctx.selected[0], 'uq')
  const a = ask('我本科毕业于昆士兰大学，准备申请悉尼大学护理硕士')
  assert.deepEqual(a.trace.entities.schools, ['00026A'])
  assert.equal(a.directory.key, '0603')
  assert.equal(ask('我本科在西悉尼大学，想学物理').directory.ids.length, 0)
  assert.equal(ask('请问去澳洲读心理学，本科是经济，可以申请吗').directory.key, '090701')
})
test('independent comparisons never swap subjects between institutions', () => {
  const a = ask('昆大商业硕士和悉尼大学护理硕士比较')
  assert.equal(a.trace.ruleId, 'directory.compare')
  const picked = a.directory.shown.map(row)
  assert.equal(picked.length, 2)
  assert.deepEqual(
    picked.map((r) => providerCodes[r[1]]),
    ['00025B', '00026A']
  )
  assert.match(picked[0][2], /Master of Business/)
  assert.match(picked[1][2], /Nursing/)
  const b = ask('第二个申请要求呢', a.ctx)
  assert.deepEqual(b.directory.codes, [picked[1][0]])
  const c = ask('护理和社工哪个更适合我')
  assert.match(body(c), /社会工作/)
  assert.ok(c.refs.includes('ahpra') && c.refs.includes('aasw'))
})
test('region filtering is state-level and campus limits are explicit', () => {
  const a = ask('我要到悉尼读金融')
  assert.equal(a.directory.region, 'NSW')
  assert.match(body(a), /实际授课校区/)
  assert.ok(findRows(a.directory).every((r) => r[7].split('/').includes('NSW')))
  const b = ask('澳洲八大外学酒店管理有什么学校')
  const ids = new Set(Object.values(coreIds))
  assert.ok(b.matches > 0 && findRows(b.directory).every((r) => !ids.has(providerCodes[r[1]])))
  const c = ask('TAFE有哪些汽修课程')
  assert.ok(
    c.matches > 0 &&
      findRows(c.directory).every((r) =>
        /TAFE|technical and further education/i.test(getProviders()[r[1]].join(' '))
      )
  )
})
test('all narrow fields have distinct questions and valid associated sources', () => {
  const keys = fieldKeys.filter((k) => k.length === 4)
  assert.deepEqual(Object.keys(checks).sort(), keys)
  assert.equal(new Set(Object.values(checks)).size, 71)
  for (const key of keys) {
    const [advice, refs] = guidance(key)
    assert.ok(advice.length > 25)
    assert.ok(refs.every((k) => sources[k]))
  }
  const a = ask('迪肯大学护理硕士怎么申请')
  assert.match(body(a), /研究型硕士/)
  assert.match(body(a), /申请顺序/)
  assert.ok(a.refs.includes('apply'))
})
test('live availability and real-world questions keep priority over directory matches', () => {
  assert.equal(ask('麦大商业分析有名额吗').trace.ruleId, 'safe.live')
  assert.equal(ask('留学生每周能工作多久').trace.topic, 'work')
  assert.equal(ask('先学语言再申澳硕有什么途径').trace.topic, 'languagePath')
  assert.equal(ask('雅思差一点').trace.topic, 'languagePath')
  assert.equal(ask('如何准备申请研究生材料').trace.topic, 'materials')
  assert.equal(ask('CRICOS0100139').directory.shown[0], '0100139')
  assert.equal(ask('只有2028年开始的蒙纳士硕士可以吗').action, 'handoff')
})

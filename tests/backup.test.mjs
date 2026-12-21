import test from 'node:test'
import assert from 'node:assert/strict'
import {
  decodeBackup,
  encodeBackup,
  limits,
  replay,
  sessionData,
  novelSessions,
  consultTurn,
} from '../src/backup.js'
import { emptyProfile, profileContext, validProfile } from '../src/profile.js'
import { stepKeys } from '../src/checklist.js'
import { isPrivate } from '../src/engine.js'
const UQ = { ...emptyProfile(), school: '昆士兰大学', track: '计算机', background: '计算机相关' }
const deakin = { ...emptyProfile(), school: '00113B', track: '0603', level: '本科', region: 'VIC' }
const turn = (q, profile = UQ, restart = false) => ({ q, profile, restart })
const record = {
  profile: deakin,
  restart: false,
  turns: [
    turn('昆大 5522', UQ, true),
    turn('英语要求呢'),
    turn('学费呢'),
    turn('入学条件呢？', deakin, true),
    turn('第一个项目的要求呢', deakin),
  ],
}
const text = encodeBackup('sessions', [record])
const read = (t) => decodeBackup(t, 'sessions')
const mutated = (fn) => {
  const doc = JSON.parse(text)
  fn(doc, doc.items[0], doc.items[0].turns[0])
  return JSON.stringify(doc)
}

test('profile session restores independent contexts without serializing any answer, URL or tool state', () => {
  const initial = replay(record),
    wire = encodeBackup('sessions', [initial])
  assert.doesNotMatch(wire, /\b(lead|ctx|trace|refs|draft|answer|html)\b|https?:\/\//)
  assert.deepEqual(read(wire), [record])
  const restored = replay(read('\ufeff' + wire)[0])
  assert.deepEqual(initial, restored)
  assert.deepEqual(restored.turns[1].a.ctx.selected, ['uqC'])
  assert.equal(restored.turns[3].a.matches, 6)
  assert.equal(restored.ctx.directory.codes.length, 1)
  assert.equal(restored.turns[4].a.action, 'handoff')
  assert.deepEqual(novelSessions([record, record], [initial]), [])
  assert.equal(novelSessions([record, record], []).length, 1)
  assert.deepEqual(sessionData(restored), record)
})
test('checklist round trip supports all 14 valid steps and an intentional empty list', () => {
  assert.equal(stepKeys.length, 14)
  for (const a of [stepKeys, [], ['00', '12', '31']])
    assert.deepEqual(decodeBackup(encodeBackup('checklist', a), 'checklist'), a)
  for (const a of [['01', '01'], ['99'], [0], ['__proto__'], [null], ['0']])
    assert.throws(() => encodeBackup('checklist', a))
  assert.throws(() => decodeBackup(text, 'checklist'))
  assert.throws(() => read(encodeBackup('checklist', [])))
})
test('unknown or inherited fields, untrusted output and incompatible versions are rejected', () => {
  for (const mutate of [
    (d) => d.version++,
    (d) => (d.edition = '2018-01-01'),
    (d) => (d.items = {}),
    (d) => (d.type = 'test'),
    (d, s) => (s.turns = []),
    (d, s) => (s.profile.school = '无此机构'),
    (d, s) => (s.profile.track = 'not-a-field'),
    (d, s) => (s.profile.background = '编造'),
    (d, s) => (s.profile.extra = 'anything'),
    (d, s) => (s.restart = 1),
    (d, s, t) => (t.a = { lead: 'forged' }),
    (d, s, t) => (t.ctx = {}),
    (d, s, t) => (t.q = 1),
    (d, s, t) => (t.profile = null),
    (d, s, t) => (t.q = ' '.repeat(4)),
    (d, s, t) => (t.q = '问'.repeat(501)),
    (d, s, t) => (t.refs = ['fake']),
  ])
    assert.throws(() => read(mutated(mutate)))
  for (const invalid of [
    '',
    '{',
    'false',
    'null',
    '{}',
    '[]',
    text.replace('{"', '{"__proto__":{},').replace(/"format"/, '"__proto__":{"polluted":1},"format"'),
  ])
    assert.throws(() => read(invalid))
  assert.equal({}.polluted, undefined)
  assert.ok(!validProfile(Object.create(UQ)))
})
test('privacy guards apply at input, serialization and restoration, even with fullwidth digits', () => {
  for (const q of [
    '请联系 abc@example.com',
    '请保存我的护照号 E12345678',
    '电话 １３８００１３８０００',
    '这里是 138-0013-8000',
    '+61 412 345 678',
    '身份证号 110101199001010010',
  ]) {
    assert.ok(isPrivate(q), q)
    assert.throws(() => read(mutated((d, s, t) => (t.q = q))), /敏感/)
    assert.throws(() => encodeBackup('sessions', [{ ...record, turns: [turn(q)] }]), /敏感/)
  }
  for (const q of [
    '<img src=x onerror=alert(1)>',
    '<script>alert(1)</script>',
    'javascript:alert(1)',
    'abc\u0000def',
    'data:text/html,boo',
    '＜iframe src=x＞',
  ])
    assert.throws(() => read(mutated((d, s, t) => (t.q = q))))
  assert.ok(read(mutated((d, s, t) => (t.q = '雅思小分 < 6 怎么办？'))))
})
test('file bytes and total and per-chat counts have independent bounds', () => {
  assert.throws(() => read('中'.repeat(800000)), /2 MB/)
  assert.throws(() => read(mutated((d) => (d.items = Array(limits.sessions + 1).fill(record)))))
  assert.throws(() => read(mutated((d, s, t) => (s.turns = Array(limits.perSession + 1).fill(t)))))
  assert.throws(() =>
    read(
      mutated((d, s, t) => {
        s.turns = Array(180).fill(t)
        d.items = [s, s, s]
      })
    )
  )
  assert.deepEqual(replay({ ...record, restart: true }).ctx, {})
})
test('selected profile supports every school and field, explicit new targets win', () => {
  assert.equal(profileContext(deakin).directory.key, '0603')
  const a = consultTurn('请根据我的背景推荐学校', deakin, {})
  assert.equal(a.matches, 6)
  const b = consultTurn('悉尼大学护理硕士怎么申请？', deakin, a.ctx)
  assert.ok(b.matches > 0)
  assert.equal(b.ctx.directory.region, '')
  assert.equal(b.ctx.directory.level, '硕士')
  assert.deepEqual(b.trace.entities.schools, ['00026A'])
  const c = consultTurn('有哪些专业', deakin, b.ctx)
  assert.deepEqual(c.trace.entities.schools, ['00026A'])
  assert.equal(c.ctx.directory.key, '')
  const d = consultTurn('换到昆大 5522', deakin, c.ctx)
  assert.deepEqual(d.ctx.selected, ['uqC'])
  assert.deepEqual(consultTurn('学费呢', deakin, d.ctx).ctx.selected, ['uqC'])
})

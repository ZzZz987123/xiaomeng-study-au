// Backups carry questions and selected options only. Never trust a saved answer,
// reference, instruction, executable markup or a serialized engine context.
import { meta } from './registry.js'
import { askSync, isPrivate } from './engine.js'
import { profileContext, validProfile } from './profile.js'
import { stepKeys } from './checklist.js'

export const limits = {
  bytes: 2 * 1024 * 1024,
  sessions: 100,
  perSession: 200,
  turns: 500,
  question: 500,
}
const stepSet = new Set(stepKeys)
const format = 'xiaomeng-au',
  version = 1
function ensure(ok, message = '备份结构不符合要求，请选择小梦导出的原始 JSON。') {
  if (!ok) throw new Error(message)
}
function keys(value, allowed) {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === allowed.length &&
    allowed.every((k) => Object.hasOwn(value, k))
  )
}
function checkQuestion(q) {
  ensure(
    typeof q === 'string' &&
      q.trim().length &&
      q.length <= limits.question &&
      q.normalize('NFKC').length <= limits.question,
    '问题不能为空，每条最多 500 个字符。'
  )
  ensure(!isPrivate(q), '备份含疑似联系方式、证件号或账号信息。请删除敏感内容后重试。')
  ensure(
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]|<\s*[!/]?\s*[a-z][^>]*>|javascript\s*:|data\s*:\s*text\/html/i.test(
      q.normalize('NFKC')
    ),
    '备份含标签、脚本或不可见控制字符，无法恢复。'
  )
}
function validateSessions(items) {
  ensure(items.length > 0 && items.length <= limits.sessions, '请选择含 1 至 100 段对话的备份。')
  let count = 0
  for (const s of items) {
    ensure(
      keys(s, ['profile', 'restart', 'turns']) &&
        validProfile(s.profile) &&
        typeof s.restart === 'boolean'
    )
    ensure(
      Array.isArray(s.turns) && s.turns.length > 0 && s.turns.length <= limits.perSession,
      '单段对话应有 1 至 200 轮。'
    )
    count += s.turns.length
    ensure(count <= limits.turns, '一次最多恢复 500 轮对话。')
    for (const turn of s.turns) {
      ensure(
        keys(turn, ['q', 'profile', 'restart']) &&
          validProfile(turn.profile) &&
          typeof turn.restart === 'boolean'
      )
      checkQuestion(turn.q)
    }
  }
}
function validate(doc, kind) {
  ensure(keys(doc, ['format', 'version', 'kind', 'edition', 'items']))
  ensure(
    doc.format === format && doc.version === version && doc.edition === meta.edition,
    '备份格式或名录版本不同，请使用相同版本的小梦。'
  )
  ensure(
    ['sessions', 'checklist'].includes(kind) && doc.kind === kind,
    '会话和申请清单是两种备份，请从对应入口恢复。'
  )
  ensure(Array.isArray(doc.items))
  if (kind === 'sessions') validateSessions(doc.items)
  else
    ensure(
      doc.items.length <= stepKeys.length &&
        new Set(doc.items).size === doc.items.length &&
        doc.items.every((id) => stepSet.has(id)),
      '清单中有重复或未知的步骤。'
    )
  return doc.items
}
export function sessionData(s) {
  return {
    profile: s.profile,
    restart: !!s.restart,
    turns: s.turns.map((t) => ({ q: t.q, profile: t.profile, restart: !!t.restart })),
  }
}
function checkSize(text) {
  ensure(
    typeof text === 'string' &&
      text.length <= limits.bytes &&
      new TextEncoder().encode(text).length <= limits.bytes,
    '备份不能超过 2 MB。'
  )
}
export function encodeBackup(kind, items) {
  const data = kind === 'sessions' ? items.map(sessionData) : [...items]
  const doc = { format, version, kind, edition: meta.edition, items: data }
  validate(doc, kind)
  const text = JSON.stringify(doc, null, 2)
  checkSize(text)
  return text
}
export function decodeBackup(text, kind) {
  checkSize(text)
  let doc
  try {
    doc = JSON.parse(text.replace(/^\ufeff/, ''))
  } catch {
    throw new Error('文件不是完整的 JSON，请重新选择或导出。')
  }
  return validate(doc, kind)
}
export function consultTurn(q, profile, ctx) {
  const prefs = profileContext(profile)
  if (ctx.last && !ctx.directory && ctx.selected?.length) delete prefs.directory
  return askSync(q, { ...prefs, ...ctx })
}
export function replay(s) {
  let ctx = {}
  const turns = s.turns.map(({ q, profile, restart }) => {
    const a = consultTurn(q, profile, restart ? {} : ctx)
    ensure(a.trace.ruleId !== 'safe.privacy', '请去掉问题中的个人信息。')
    ctx = a.ctx
    return { q, profile, restart, a }
  })
  return { ...s, turns, ctx: s.restart ? {} : ctx, draft: '' }
}
export function novelSessions(incoming, history) {
  const signature = (s) => JSON.stringify(sessionData(s))
  const known = new Set(history.map(signature))
  return incoming.filter((s) => {
    const id = signature(s)
    if (known.has(id)) return false
    known.add(id)
    return true
  })
}

import meta from './registry-meta.json' with { type: 'json' }
import fields from './fields.json' with { type: 'json' }
import { aliases, coreIds, levelNames, studyLevels, terms, regionNames } from './aliases.js'
import { providerCodes, providerIndex, columns, getProviders, allRows, row } from './registry-table.js'
export {
  fields,
  meta,
  aliases,
  coreIds,
  levelNames,
  studyLevels,
  regionNames,
  providerCodes,
  providerIndex,
  getProviders,
  allRows,
  row,
}
export const norm = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
export const fieldKeys = Object.keys(fields).sort()
export const broad = fieldKeys.filter((k) => k.length === 2)
export const nameFor = (k) =>
  fields[k]?.[0] || fields[k.slice(0, 4)]?.[0] || fields[k.slice(0, 2)]?.[0] || '未细分'
export const nameOf = (i) => aliases[providerCodes[i]]?.split('|')[0] || getProviders()[i][1]
export const titleFor = (r) => nameOf(r[1]) + ' · ' + r[2]
export const courseLink = (code) =>
  'https://cricos.education.gov.au/Course/CourseDetails.aspx?CourseCode=' + encodeURIComponent(code)
export const fmt = (r) =>
  r[0] +
  ' ｜ ' +
  levelNames[r[3]] +
  ' ｜ ' +
  (r[6] ? r[6] + ' 周' : '时长待核') +
  ' ｜ ' +
  (r[7] || '地点待核')
const labelMap = new Map()
for (const [code, labels] of Object.entries(aliases)) {
  const i = providerIndex(code)
  if (i < 0) continue
  for (const a of labels.toLowerCase().split('|')) {
    if (!labelMap.has(a)) labelMap.set(a, [])
    labelMap.get(a).push(i)
  }
}
const labelKeys = [...labelMap.keys()].sort((a, b) => b.length - a.length)
const wordExpression = (word) => {
  const literal = word.replace(/[.*+?^$()|[\]\\]/g, '\\$&')
  return /^[a-z]/i.test(word) ? '(?<![a-z])' + literal + '(?![a-z])' : literal
}
const labelsRx = new RegExp(labelKeys.map(wordExpression).join('|'), 'ig')
let places, nameIndex
export function getPlaces() {
  if (places) return places
  nameIndex = new Map()
  places = getProviders().map(([id, name, brand], i) => {
    const terms = [
      ...new Set([id, name, brand, ...(aliases[id] || '').split('|')].filter(Boolean).map(norm)),
    ]
    for (const t of terms) {
      if (!nameIndex.has(t)) nameIndex.set(t, [])
      nameIndex.get(t).push(i)
    }
    return { i, id, terms }
  })
  return places
}

export function placeMatches(text, full = false) {
  const lower = text.toLowerCase(),
    matched = []
  const codeRx = /(?<![a-z0-9])\d{5}[a-z](?![a-z0-9])/gi
  for (const m of lower.matchAll(codeRx)) {
    const i = providerIndex(m[0].toUpperCase())
    if (i >= 0) matched.push({ at: m.index, word: m[0], ids: [i] })
  }
  for (const m of lower.matchAll(labelsRx)) {
    const a = m[0]
    if (
      (a === '新南' || a === '西澳' || a === '塔斯马尼亚') &&
      /^(?:新南威尔士州|西澳州|塔斯马尼亚州)/.test(lower.slice(m.index))
    )
      continue
    matched.push({ at: m.index, word: a, ids: labelMap.get(a) })
  }
  const byName =
    /[a-z]{3}/.test(lower) &&
    (full ||
      /college|school|university|institute|tafe|academy|pty ltd|education|training/.test(lower) ||
      (!matched.length &&
        /^[a-z &.()-]{6,}$/i.test(lower) &&
        !/tuition|fees?|ielts|english|phd|business|computer|master/.test(lower)))
  if (byName) {
    const items = getPlaces(),
      plain = norm(lower)
    if (nameIndex.has(plain)) return [{ at: 0, word: lower, ids: nameIndex.get(plain) }]
    if (!matched.length) {
      // Prefer the longest institutional name, avoiding nested short trading names.
      let best = ''
      for (const p of items)
        for (const t of p.terms) {
          if (t.length >= 6 && t.length > best.length && plain.includes(t)) best = t
        }
      if (best) return [{ at: 0, word: best, ids: nameIndex.get(best) }]
    }
  }
  return matched.sort((a, b) => a.at - b.at)
}
export const matchPlace = (text) => [...new Set(placeMatches(text).flatMap((m) => m.ids))]
const vocabulary = new Map()
// User-facing synonyms override official names when a term crosses subject codes.
for (const [s, k] of Object.entries(terms))
  for (const word of s.toLowerCase().split('|')) vocabulary.set(word, k)
for (const k of fieldKeys) {
  for (const raw of fields[k]) {
    const word = raw.toLowerCase()
    if (!vocabulary.has(word) && word.length > 1) vocabulary.set(word, k)
  }
}
vocabulary.set('人工智能', '020119')
vocabulary.set('ai', '020119')
const words = [...vocabulary.keys()].sort((a, b) => b.length - a.length)
const subjectWords = words.map((word) => [
  word,
  /^[a-z]/.test(word) ? new RegExp(wordExpression(word)) : null,
])
export function detectSubject(text) {
  const target = text.toLowerCase().replace(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '')
  const code = target.match(/(?:asced\s*(?:代码)?\s*[:：]?\s*|^)(\d{6}|\d{4}|\d{2})(?![a-z0-9])/i)?.[1]
  if (code && fields[code] && !/年|澳币|澳元|周租|学费/.test(target))
    return { key: code, label: nameFor(code), word: code }
  for (const [word, rx] of subjectWords) {
    if (!target.includes(word) || (rx && !rx.test(target))) continue
    const k = vocabulary.get(word)
    return { key: k, label: k[0] === '*' ? word : nameFor(k), word }
  }
  return null
}
export function detectLevel(t) {
  if (/研究型硕士|研究硕|master.{0,10}research/i.test(t)) return '研究型硕士'
  if (/授课型硕士|master.{0,10}coursework/i.test(t)) return '授课型硕士'
  if (/博士|读博|ph\.?d\b|doctoral/i.test(t)) return '博士'
  if (/研究生证书|研究生文凭|graduate (?:certificate|diploma)/i.test(t)) return '研究生证书或文凭'
  if (/副学士|associate degree/i.test(t)) return '副学士'
  if (/硕士|读研|申研|研究生|master|法硕|mba|llm|(?:^|\W)jd\b/i.test(t)) return '硕士'
  if (/本科|学士|bachelor/i.test(t)) return '本科'
  if (/中小学|小学$|高中$|中学$/.test(t)) return '中小学'
  if (/文凭|diploma|技校|职业教育|高职|tafe课程/i.test(t)) return '职业教育与文凭'
  return ''
}
const shorthand = {
  NSW: '新州|新南威尔士州',
  VIC: '维州|维多利亚州',
  QLD: '昆州|昆士兰州',
  WA: '西澳州|西澳大利亚州',
  SA: '南澳州|南澳大利亚州',
  TAS: '塔州|塔斯马尼亚州',
  ACT: '首都领地',
  NT: '北领地',
}
const states = Object.entries(shorthand).map(([k, v]) => [k, new RegExp(v + '|\\b' + k + '\\b', 'i')])
export function detectRegion(t) {
  return states.find(([, rx]) => rx.test(t))?.[0] || ''
}
const boosts = {
  '020119': 'artificial intelligence|machine learning',
  '0603': 'nursing',
  '0701': 'teaching',
  '070101': 'early childhood',
  '070103': 'primary',
  '070105': 'secondary',
  '070115': 'tesol',
  '090501': 'social work',
  '090701': 'psychology',
  '0909': 'juris doctor|laws',
  '0309': 'civil engineering',
  '030701': 'mechanical engineering',
  '031301': 'electrical engineering',
  '0201': 'computer science',
  '02': 'information technology',
  '040101': 'architecture',
  '0801': 'accounting',
  '0811': 'finance',
  1007: 'communication|media',
  '061701': 'physiotherapy',
  '0613': 'public health',
  '0607': 'dental|dentistry',
  '0601': 'medicine',
  '0605': 'pharmacy',
  '0611': 'veterinary',
  '091519': 'translat|interpret',
  '0919': 'economics',
  '081103': 'actuarial',
  '089901': 'supply chain',
  100101: 'music',
  110109: 'cookery',
  '070301': 'curriculum',
  '07': 'education|teaching',
}
const titleHints = new Map()
for (const [id, word] of Object.entries(boosts)) titleHints.set(id, new RegExp(word, 'i'))
for (const key of Object.values(terms))
  if (key.startsWith('*')) titleHints.set(key, new RegExp(key.slice(1), 'i'))
function titleMatch(k, s) {
  return titleHints.get(k)?.test(s) ?? false
}

let levels, regions, fieldsIndex, normalizedTitles
const titleIndex = new Map()
const noHits = []
function append(target, k, i) {
  let list = target.get(k)
  if (!list) target.set(k, (list = []))
  list.push(i)
}
function indexLevels() {
  const { levels: lv } = columns()
  const ids = levelNames.map((_, id) =>
    Object.keys(studyLevels).filter((k) => studyLevels[k].includes(id))
  )
  const map = new Map()
  for (let i = 0; i < lv.length; i++) for (const k of ids[lv[i]]) append(map, k, i)
  return map
}
function indexRegions() {
  const {
      regions: [names, ix],
    } = columns(),
    map = new Map()
  const parts = names.map((s) => (s ? s.split('/') : []))
  for (let i = 0; i < ix.length; i++) for (const k of parts[ix[i]]) append(map, k, i)
  return map
}
const prefixes = (s) =>
  s ? [s.slice(0, 2), s.slice(0, 4), s].filter((k, i, a) => k && a.indexOf(k) === i) : []
function indexFields() {
  const {
    primary: [a, ia],
    secondary: [b, ib],
  } = columns()
  const main = a.map(prefixes),
    extra = b.map(prefixes),
    map = new Map()
  for (let i = 0; i < ia.length; i++) {
    const p = main[ia[i]],
      s = extra[ib[i]]
    for (const k of p) append(map, k, i)
    for (const k of s) if (!p.includes(k)) append(map, k, i)
  }
  return map
}
// Merge two ordered posting lists, counting a dual field or title match once.
function union(a, b) {
  if (!a.length) return b
  if (!b.length) return a
  const r = []
  let i = 0,
    j = 0
  while (i < a.length || j < b.length) {
    if (j === b.length || a[i] < b[j]) r.push(a[i++])
    else if (i === a.length || b[j] < a[i]) r.push(b[j++])
    else {
      r.push(a[i++])
      j++
    }
  }
  return r
}
function byField(key) {
  const hint = titleHints.get(key)
  if (hint && titleIndex.has(key)) return titleIndex.get(key)
  const verified = key.startsWith('*') ? noHits : (fieldsIndex ??= indexFields()).get(key) || noHits
  if (!hint) return verified
  const {
      titles: [names, ix],
    } = columns(),
    matches = names.map((s) => hint.test(s))
  const candidates = []
  for (let i = 0; i < ix.length; i++) if (matches[ix[i]]) candidates.push(i)
  const result = union(verified, candidates)
  titleIndex.set(key, result)
  return result
}
function byProvider(ids) {
  const { offsets } = columns(),
    list = []
  for (const p of [...new Set(ids)].sort((a, b) => a - b)) {
    if (!Number.isInteger(p) || p < 0 || p >= meta.providers) continue
    for (let i = offsets[p]; i < offsets[p + 1]; i++) list.push(i)
  }
  return list
}
function intersect(a, b) {
  if (!a.length || !b.length) return noHits
  const r = []
  let i = 0,
    j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      r.push(a[i])
      i++
      j++
    } else if (a[i] < b[j]) i++
    else j++
  }
  return r
}
const coreSet = new Set(Object.values(coreIds))
let outsideCore, tafeOnly
function indexed({ ids = [], level = '', region = '', key = '', excludeCore = false, tafe = false }) {
  const lists = []
  if (ids.length) lists.push(byProvider(ids))
  if (excludeCore)
    lists.push(
      (outsideCore ??= byProvider(providerCodes.flatMap((code, i) => (coreSet.has(code) ? [] : [i]))))
    )
  if (tafe)
    lists.push(
      (tafeOnly ??= byProvider(
        getProviders().flatMap((p, i) =>
          /tafe|technical and further education/i.test(p[1] + ' ' + p[2]) ? [i] : []
        )
      ))
    )
  if (level) lists.push((levels ??= indexLevels()).get(level) || noHits)
  if (region) lists.push((regions ??= indexRegions()).get(region) || noHits)
  if (key) lists.push(byField(key))
  if (!lists.length) return null
  lists.sort((a, b) => a.length - b.length)
  return lists.reduce(intersect)
}
export function findRows(filter = {}) {
  const { text = '', codes = [] } = filter
  const rows = allRows(),
    indices = indexed(filter)
  const clean = norm(text)
  if (codes.length) {
    const allowed = indices && new Set(indices.map((i) => rows[i][0]))
    return codes
      .map(row)
      .filter(
        (r) =>
          r &&
          (!allowed || allowed.has(r[0])) &&
          (!clean || norm(r[2]).includes(clean) || r[0].toLowerCase().includes(clean))
      )
  }
  if (!clean) return indices ? indices.map((i) => rows[i]) : rows
  const {
    titles: [names, ix],
  } = columns()
  normalizedTitles ??= names.map(norm)
  const out = [],
    byCode = /\d/.test(clean),
    n = indices ? indices.length : rows.length
  for (let i = 0; i < n; i++) {
    const at = indices ? indices[i] : i
    if (
      normalizedTitles[ix[at]].includes(clean) ||
      (byCode && rows[at][0].toLowerCase().includes(clean))
    )
      out.push(rows[at])
  }
  return out
}
export function samples(rows, filter, limit = 3) {
  const score = (r) =>
    (titleMatch(filter.key, r[2]) ? 100 : 0) +
    (r[4].startsWith(filter.key || '-') ? 10 : 0) +
    (r[3] === 8 ? 7 : r[3] === 7 ? 5 : 0) -
    Math.min(r[2].length, 90) / 10
  const best = new Map()
  for (const r of rows) {
    const last = best.get(r[1])
    if (!last || score(last) < score(r)) best.set(r[1], r)
  }
  const ranked = [...best.values()].sort((a, b) => score(b) - score(a))
  const first = filter.ids?.length ? filter.ids.map((i) => best.get(i)).filter(Boolean) : []
  const sample = [...new Set([...first, ...ranked.slice(0, limit)])]
  if (sample.length < limit)
    sample.push(
      ...rows
        .filter((r) => !sample.includes(r))
        .sort((a, b) => score(b) - score(a))
        .slice(0, limit - sample.length)
    )
  return sample.slice(0, limit)
}

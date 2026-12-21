import {
  detectLevel,
  detectRegion,
  detectSubject,
  fieldKeys,
  findRows,
  getPlaces,
  placeMatches,
  norm,
} from './registry.js'

export function searchInstitutions(input) {
  const s = norm(input)
  const places = getPlaces()
  if (!s) return places
  const exact = places.filter((p) => p.terms.includes(s))
  if (exact.length) return exact
  const tokens = input.toLowerCase().split(/\s+/).map(norm).filter(Boolean)
  return places.filter((p) => tokens.every((token) => p.terms.some((t) => t.includes(token))))
}
const levelWords =
  /授课型硕士|研究型硕士|研究硕|研究生证书|研究生文凭|副学士|硕士|读研|申研|研究生|本科|学士|博士|读博|文凭|中小学|高职|职业教育|技校|\b(graduate (certificate|diploma)|associate degree|diploma|master'?s?|bachelor'?s?|doctoral|ph\.?d|by coursework|by research)\b/gi
const states =
  /新南威尔士州|西澳大利亚州|南澳大利亚州|塔斯马尼亚州|首都领地|昆士兰州|维多利亚州|北领地|新州|维州|昆州|西澳州|南澳州|塔州|\b(?:nsw|vic|qld|wa|sa|tas|act|nt)\b/gi
const filler =
  /澳大利亚|澳洲|全澳|专业|学校|课程|大学|院校|学位|学科|方向|只看|有没有|有哪些|学什么|申请|怎么|查找|查询|的|和|与|注册代码|注册|代码|\b(of|the|and|in|a|at|for|cricos|asced|programs?|degree|courses?)\b/gi
const strip = (text, word) => {
  const pos = text.indexOf(word)
  if (pos >= 0) return text.slice(0, pos) + ' ' + text.slice(pos + word.length)
  // An institution's registered trading name may contain punctuation.
  const key = norm(word),
    flat = norm(text)
  return key && flat.includes(key) ? flat.replace(key, ' ') : text
}
function subtractScope(input) {
  let rest = input
  const matches = placeMatches(input, true)
  for (const hit of matches) rest = strip(rest, hit.word)
  const ids = [...new Set(matches.flatMap((m) => m.ids))]
  const codes = Array.from(rest.matchAll(/(?<![a-z0-9])\d{6}[a-z0-9](?![a-z0-9])/gi), (m) =>
    m[0].toUpperCase()
  )
  for (const code of codes) rest = strip(rest, code.toLowerCase())
  const region = detectRegion(rest),
    level = detectLevel(rest)
  rest = rest.replace(states, ' ')
  const numeric = rest.match(/\b(?:\d{6}|\d{4}|\d{2})\b/g)?.find((k) => fieldKeys.includes(k))
  const field = numeric ? { key: numeric, word: numeric } : detectSubject(rest)
  if (field) rest = strip(rest, field.word)
  rest = rest.replace(levelWords, ' ').replace(filler, ' ')
  return {
    ids,
    codes,
    region,
    level,
    key: field?.key || '',
    words: rest
      .split(/[\s,，.·、/()]+/)
      .map(norm)
      .filter(Boolean),
  }
}
export function searchCourses(raw, scope = {}) {
  const text = raw.normalize('NFKC').trim().toLowerCase().slice(0, 160)
  if (!text) return findRows(scope)
  const { ids, codes, region, level, key, words } = subtractScope(text)
  const f = { ...scope }
  if (region && scope.region && region !== scope.region) return []
  if (level && scope.level && level !== scope.level) {
    if (scope.level === '硕士' && level.endsWith('型硕士')) f.level = level
    else if (!(level === '硕士' && scope.level.endsWith('型硕士'))) return []
  }
  f.region ||= region
  f.level ||= level
  if (ids.length) {
    f.ids = scope.ids?.length ? ids.filter((i) => scope.ids.includes(i)) : ids
    if (!f.ids.length) return []
  }
  if (codes.length) {
    f.codes = scope.codes?.length ? codes.filter((c) => scope.codes.includes(c)) : codes
    if (!f.codes.length) return []
  }
  f.key ||= key
  let list = findRows(f)
  if (key && key !== f.key) {
    const within = new Set(findRows({ key }))
    list = list.filter((r) => within.has(r))
  }
  if (!words.length)
    return ids.length ||
      codes.length ||
      key ||
      region ||
      level ||
      /^(全部|全澳|院校|学校|课程|大学|专业)$/.test(text)
      ? list
      : []
  // A partial school name can be combined with a title term, in any order.
  const unscoped = !ids.length
  for (const token of words) {
    const matchingSchools =
      unscoped && token.length > 1
        ? new Set(
            getPlaces()
              .filter((p) => p.terms.some((t) => t.includes(token)))
              .map((p) => p.i)
          )
        : null
    if (!matchingSchools?.size) {
      const rows = findRows({ ...f, text: token })
      if (words.length === 1 && (!key || key === f.key)) return rows
      const hits = new Set(rows)
      list = list.filter((r) => hits.has(r))
    } else {
      const hits = new Set(findRows({ ...f, text: token }))
      list = list.filter((r) => matchingSchools.has(r[1]) || hits.has(r))
    }
    if (!list.length) break
  }
  return list
}

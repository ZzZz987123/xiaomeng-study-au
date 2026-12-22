// One question, one canonical representation. Keep English token boundaries for course names.
export function normalizeRequest(raw) {
  const q = String(raw ?? '')
    .trim()
    .normalize('NFKC')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 500)
  const lower = q
    .toLowerCase()
    .replace(/cricos(?=\d{5,7})/g, 'cricos ')
    .replace(
      /\b(uq|monash|usyd|unsw|unimelb|anu|uwa|adelaide)(?=\d{4,5}\b|mc-|mmgnt|maita|maacc|[cb]600\d)/gi,
      '$1 '
    )
    .replace(/(?<=[\u4e00-\u9fff])\s+|\s+(?=[\u4e00-\u9fff])/gu, '')
  const compact = lower.replace(/[\s，。？！、,!?]/g, '')
  return { q, lower, compact }
}

export function studyYears(text) {
  const cn = '〇一二三四五六七八九'
  const words = text.replace(
    /二[〇零][〇零一二三四五六七八九]{2}/g,
    (x) => ' ' + Array.from(x, (ch) => (ch === '零' ? 0 : cn.indexOf(ch))).join('')
  )
  const years = []
  for (const match of words.matchAll(
    /(?<![\da-z])((?:19|20)\d\d|[2-9]\d)(?![\da-z]|\s*(?:澳元|澳币|元|刀|rmb|aud|美元|周|个月|学分|小时))|(?<![\da-z])((?:20)?\d\d)(?=\s*(?:[st][1-3]|fall|spring))/gi
  )) {
    const raw = match[1] || match[2],
      end = match.index + raw.length
    const suffix = words.slice(end)
    if (
      /^\s*年?(?:本科|高中|专科|硕士|大学)?(?:毕业|参加高考|取得学位|开始工作|起工作|拿到学位)/.test(
        suffix
      )
    )
      continue
    if (
      raw.length === 2 &&
      (!/^\s*(?:年|[st][1-3]|fall|spring)/i.test(suffix) ||
        /^\s*年(?:学费|生活费)?\s*(?:澳元|刀|元|万)/.test(suffix))
    )
      continue
    if (
      raw.length === 4 &&
      !/^\s*(?:年|[st][123]|fall|spring)/i.test(suffix) &&
      !/^20[2-9]\d$/.test(raw)
    )
      continue
    if (
      /(?:房租|生活费|周租|杂费|其他费用|汇率)\s*$/.test(words.slice(0, match.index)) &&
      !/^年/.test(suffix)
    )
      continue
    years.push(Number(raw.length === 2 ? '20' + raw : raw))
  }
  return [...new Set(years)]
}
// Accept registration codes, but never put private identifiers into routing traces or exports.
export function privateText(q) {
  const text = q.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\bcricos(?=\d{7}\b)/gi, 'cricos ')
  return (
    /1[3-9]\d{9}|[\w.+-]+@[\w.-]+\.[a-z]+|(?<![a-z])[a-z]{1,2}\d{7,9}\b|\d{15,19}|(?:护照号|身份证号|验证码|银行卡|password|密码|手机号|电话|微信号|邮箱).{0,6}[a-z0-9]{4,}|(?:\+?61[ -]?4|04)(?:[\s-]?\d){8}(?!\d)/i.test(
      text
    ) || /(?:^|[^\d])1[3-9](?:[\s-]?\d){9}(?!\d)|(?:^|[^\d])(?:\d{4}[ -]){3}\d{4}(?!\d)/.test(text)
  )
}
export const isPrivate = (raw) => privateText(String(raw ?? '').normalize('NFKC'))

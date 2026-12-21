export const defaults = { tuition: 50000, rent: 400, weeks: 52, living: 1100, other: 3500, rate: 4.7 }
export const caps = { tuition: 500000, rent: 10000, weeks: 53, living: 50000, other: 200000, rate: 20 }
export const num = (v) => v.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
export function calculate({ tuition, rent, weeks, living, other, rate }) {
  const parts = [tuition, rent * weeks, living * 12, other]
  const total = parts.reduce((n, v) => n + v, 0)
  return { parts, total, cny: total * rate, monthlyRent: (rent * weeks) / 12 }
}
const amount = String.raw`(\d+(?:\.\d+)?)\s*(万|千|k)?`
function extract(text, re) {
  const m = text.match(re)
  if (!m) return
  return Number(m[1]) * ({ 万: 10000, 千: 1000, k: 1000 }[m[2]] || 1)
}
export function amounts(raw, normalized = false) {
  const q = (normalized ? raw : raw.normalize('NFKC'))
    .toLowerCase()
    .replace(/(?<!\d)20[2-3]\d(?!\d)(?!\s*(?:澳元|刀|澳币))/g, ' 年份 ')
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, '')
    .replace(/\s/g, '')
  const after = (label) =>
    new RegExp('(?:' + label + ')(?:是|为|大概|约|按|算|要|aud|a?\\$|[:=])*' + amount)
  const values = {
    tuition:
      extract(q, after('学费(?:一年|每年)?|tuition')) ??
      extract(q, new RegExp('(?<![\\d.])' + amount + '(?:澳元|澳币|刀)(?:一年)?学费')) ??
      extract(q, /(\d+(?:\.\d+)?)(万|千|k)(?:一年)?学费/),
    rent:
      extract(q, after('周租(?:金)?|(?:每周|一周)(?:房租|租金)?|(?:房租|租金)(?:每周|一周)')) ??
      extract(q, new RegExp(amount + '(?:澳元|澳币|刀)?(?:/周|一周|每周|周租)')),
    living:
      extract(q, after('(?:每月|月)(?:生活费|日常开支|吃饭交通)|生活费(?:每月|一个月|月)')) ??
      extract(q, new RegExp('生活费' + amount + '(?:澳元|澳币|刀)?(?:一个月|每月|/月)')),
    other: extract(q, after('杂费|其[他它](?:费用|开支|支出)?|额外支出|保险(?:和|与|及|、)机票合计')),
    rate: extract(q, after('汇率')),
    weeks: extract(q, /(\d+(?:\.\d+)?)周(?!租)/),
  }
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))
}
const monthlyRent =
  /月租|(?:房租|租金)(?:一个月|每月|月)|(?:每月|一个月)(?:房租|租金)|(?:房租|租金)\D{0,3}\d+(?:\.\d+)?(?:澳元|澳币|刀)?(?:一个月|每月|\/月)/
const quotedRent = /(?:房租|租金)(?:是|为|大概|约|按|算|要|aud|a?\$|[:=])*\d/i
const foreignCurrency = /人民币|rmb|cny|￥|¥|美元|美金|港币|英镑|usd|hkd|gbp/i
export function budgetIssue(raw, parsed = amounts(raw), normalized = false) {
  const text = (normalized ? raw : raw.normalize('NFKC')).replace(/\s/g, '')
  if (
    /(?:生活费|开销).{0,12}(?:已含|包含|包括|含了?)(?:房租|住宿|租金)|(?:含房租|含租金).{0,6}生活费/.test(
      text
    ) &&
    !/不含|不包括|不包含|未含/.test(text)
  )
    return '请先把生活费中的房租扣除，再输入每月非房租开支。暂不重复计算房租。'
  if (/(?:每周|每月|一年)(?:各|约|都)?\d+(?:小时|个小时|天|门|学分)/.test(text))
    return '时间或学分不能折算为租金。请明确标出周租及年学费。'
  if (foreignCurrency.test(text.replace(/汇率.{0,12}人民币/, '')))
    return '请用澳元填写各项开支，并把汇率单列。不同币种暂不相加。'
  if (monthlyRent.test(text) || (quotedRent.test(text) && parsed.rent == null))
    return '请确认租金周期。请按合同提供澳元周租，月租可先乘 12 再除以 52 折算。暂不把这笔房租当成周租。'
  if (
    parsed.weeks != null &&
    (!Number.isInteger(parsed.weeks) || parsed.weeks < 1 || parsed.weeks > caps.weeks)
  )
    return '本工具按一年试算，请填写当年实际租住的完整周数（1 至 53 周）。跨年合同请分年计算。'
  if (/每学期|一学期|两年总|两年学费|学费.{0,9}\/学期/.test(text))
    return '请先核对一年对应的学费。学期费用或整个学位的总价不能直接计为一年。'
  if (/[负-]\d|(?:学费|周租)(?!一年)[一二三四五六七八九十两]+/.test(text))
    return '请用非负的阿拉伯数字填写澳元金额，例如年学费 50000、周租 450。'
  if (
    Object.entries(parsed).some(([key, value]) => value > caps[key] || (key === 'rate' && value <= 0))
  )
    return '有数字超出试算范围，请核对小数点、汇率和金额单位后再算。'
  return ''
}
export function estimate(raw, prior = {}, course, p = amounts(raw), issue = budgetIssue(raw, p)) {
  if (issue) return null
  const inputs = { weeks: 52, ...prior, ...p }
  if (course?.fee != null && inputs.tuition == null) inputs.tuition = course.fee
  if (
    Object.entries(inputs).some(
      ([k, v]) => !(v >= 0 && v <= caps[k]) || (['weeks', 'rate'].includes(k) && !v)
    )
  )
    return null
  const lines = [],
    missing = []
  const { tuition, rent, weeks, living, other, rate } = inputs
  function line(number, unit, label) {
    if (number == null) {
      missing.push(label)
      return
    }
    lines.push(
      label + ' ' + num(number) + (unit > 1 ? ' × ' + unit + ' ＝ ' + num(number * unit) : '') + ' 澳元'
    )
  }
  line(tuition, 1, '年学费')
  line(rent, weeks, '周租')
  line(living, 12, '每月非房租开支')
  line(other, 1, '其他费用')
  const { total, cny, monthlyRent } = calculate({
    tuition: 0,
    rent: 0,
    living: 0,
    other: 0,
    rate: 0,
    ...inputs,
  })
  if (!lines.length) return null
  const totalLine =
    '按' +
    (missing.length ? '已知项目小计' : '所填项目全年合计') +
    '约 ' +
    num(total) +
    ' 澳元' +
    (rate ? '，按汇率 ' + rate + ' 折合 ' + num(cny) + ' 元人民币' : '') +
    '。'
  if (rent != null)
    lines.push(
      (weeks === 52 ? '按 52 周平摊' : '按 ' + weeks + ' 周租期平摊至 12 个月') +
        '，月均房租约 ' +
        num(monthlyRent) +
        ' 澳元。'
    )
  if (missing.length)
    lines.push('还没计入' + missing.join('、') + '。可继续补充金额，或在预算工具里逐项调整。')
  lines.push(
    '请按实际合同核对租期，并给保险、签证、机票和安置费留够空间。可退押金另备，避免重复计入预付租金。'
  )
  return { inputs, lines, totalLine, total, monthlyRent }
}

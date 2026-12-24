import { course, title, sources } from './knowledge.js'
import { nameOf, providerIndex, regionNames } from './registry.js'
import { icon } from './art.js'
import { esc, btn } from './ui.js'

export const displayMs = 3000
const categories = {
  directory: '全国课程名录',
  catalog: '精研项目',
  budget: '费用试算',
  guide: '留学指南',
  safe: '咨询范围',
}
const moneyUnits = {
  tuition: '年学费',
  rent: '周租',
  weeks: '租期',
  living: '月生活费',
  rate: '汇率',
  other: '其他支出',
}
// Describe outputs of the local lookup. Do not re-run a search, fetch remote pages,
// replay a question verbatim, or present machine timings as research in progress.
export function lookupFacts(a) {
  const e = a.trace.entities
  const names = (e.schools || []).map((code) => {
    const index = providerIndex(code)
    return index >= 0 ? nameOf(index) : code
  })
  return [
    ...new Set(
      [
        ...names,
        e.discipline,
        e.level,
        regionNames[e.region],
        ...(e.courseCodes || []),
        ...(e.cricos || []),
        ...(e.years || []).map((y) => y + ' 年'),
        ...(e.budget || []).map((k) => moneyUnits[k]),
      ].filter(Boolean)
    ),
  ]
}
function evidence(a) {
  if (a.directory?.shown?.length) return 'CRICOS · ' + a.directory.shown.join('、')
  if (a.trace.route === 'catalog') {
    const records = (a.exampleIds || a.ctx.selected || []).map(course).filter(Boolean)
    if (records.length) return records.map((c) => c.code || title(c)).join('、')
  }
  if (a.trace.route === 'budget')
    return a.ctx.inputs ? '按填写的费用与周期逐项合计' : '核对金额、币种和计费周期'
  return a.refs.length ? sources[a.refs[0]][0] : a.trace.reason
}
export function lookupSteps(a) {
  const facts = lookupFacts(a)
  const handoff = a.action === 'handoff'
  const n = new Set(a.refs).size
  const summary = handoff
    ? '列出需人工确认的事项'
    : n
      ? '附上 ' + n + ' 项资料，方便逐项核对'
      : '整理下一步建议'
  return [
    ['Search', '识别问题', facts.join(' · ') || a.trace.reason],
    ['BookOpenCheck', categories[a.trace.route], evidence(a)],
    [handoff ? 'UserRound' : 'FileCheck2', handoff ? '核实边界' : '整理回答', summary],
  ]
}

export function previewHtml({ q, a }) {
  const lines = lookupSteps(a)
    .map(
      ([symbol, label, text], i) =>
        '<div class="lookup-line" data-stage="' +
        i +
        '"><span>' +
        icon(symbol, 16) +
        '</span><strong>' +
        esc(label) +
        '</strong><small title="' +
        esc(text) +
        '">' +
        esc(text) +
        '</small></div>'
    )
    .join('')
  return (
    '<article class="turn preview"><div class="mine">' +
    esc(q) +
    '</div><div class="theirs"><img class="avatar" alt="小梦"><section class="lookup">' +
    '<div class="between"><h3>' +
    icon('Sparkles', 18) +
    ' 小梦正在整理回答</h3><span>本地处理</span></div>' +
    '<div class="lookup-steps" role="status">' +
    lines +
    '</div>' +
    '<div class="between"><div class="lookup-track" aria-hidden="true"><i></i></div>' +
    btn('cancelReply', '取消', '', 'plain') +
    btn('skipReply', '立即查看', 'ArrowRight', 'soft') +
    '</div></section></div></article>'
  )
}

// One pending turn belongs to one session. Its answer becomes visible and is
// committed to history together, including when the user skips the preview.
export function playPreview(element, finish) {
  const lines = [...element.querySelectorAll('.lookup-line')]
  let active = true
  const timers = []
  function step(n) {
    lines.forEach((line, i) => {
      line.classList.toggle('show', i <= n)
      line.classList.toggle('current', i === n)
      line.setAttribute('aria-hidden', String(i > n))
    })
  }
  const stop = () => {
    if (!active) return false
    active = false
    timers.forEach(clearTimeout)
    return true
  }
  const reveal = () => {
    if (stop()) finish()
  }
  element.style.setProperty('--duration', displayMs + 'ms')
  step(0)
  for (let i = 1; i < lines.length; i++)
    timers.push(setTimeout(() => step(i), (i * displayMs) / lines.length))
  timers.push(setTimeout(reveal, displayMs))
  return { stop, reveal }
}

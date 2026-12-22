import { extractEntities } from './entities.js'
import { earlyRules, rules, choose } from './rules.js'
import { normalizeRequest, privateText } from './normalize.js'
import { nationalAnswer, compareDirections } from './coach.js'
import { tailor, prices } from './advice.js'
import {
  guides,
  course,
  school,
  sources,
  topic,
  output,
  compare,
  oneCourse,
  clarify,
  persona,
  unique,
} from './knowledge.js'
import { createIndex } from './retriever.js'
import { estimate, budgetIssue } from './budget.js'

const rank = createIndex(guides)
function handoff(
  reason,
  refs = ['apply'],
  details = [
    '整理学校、项目英文全称、目标入学季与待核对条件，请招生办书面回复。',
    '可以点下方生成一份核实清单。无需在这里提供证件号、电话或账户信息。',
  ]
) {
  return output('建议人工核实', reason, details, refs, 'handoff', [
    '澳洲八大有哪些？',
    '留学预算怎么做？',
  ])
}
const nextQuestions = {
  rent: ['悉尼租房押金最多多少？', '周租 450 一年多少钱？'],
  money: ['学费 50000 周租 400 每月生活费 1000', '如何申请奖学金？'],
  visa: ['GS 需要写什么？', 'OSHC 怎么买？'],
  offer: ['学生签证怎么申请？', '行前准备清单'],
  choose: ['对比昆大和蒙纳士的 IT 硕士', '高考可以直申澳洲本科吗？'],
  english: ['新南商科雅思要求', '蒙纳士 IT 硕士的英语要求'],
  start: ['大三怎么排时间线？', '需要哪些申请材料？'],
}
function guideAnswer(id, q, f) {
  const g = topic(id)
  const answer = output(
    g.title,
    g.lead,
    [...g.details],
    g.refs,
    g.action,
    nextQuestions[id] || ['申请材料有哪些？', '留学一年多少钱？']
  )
  return tailor(answer, id, q, f)
}
function catalogAnswer({ f, q, label }) {
  if (label === 'prices') return prices(f)
  if (label === 'joint') {
    const a = oneCourse(f.chosen[0], q, f.background),
      g = guideAnswer('materials', q, f)
    a.details.push('申请材料 ｜ ' + g.lead, ...g.details)
    a.refs = unique([...a.refs, ...g.refs])
    return a
  }
  if (f.chosen.length > 1) return compare(f.chosen)
  if (f.chosen.length === 1) {
    const a = oneCourse(f.chosen[0], q, f.background)
    if (!f.exact && f.explicit)
      a.details.unshift('以下按精研库中的 ' + f.chosen[0].en + ' 举例。同校其他项目请按全名分别核实。')
    return a
  }
  if (!f.ids.length && f.track) {
    const suggestions =
      f.track === '计算机'
        ? [
            (f.background === '计算机相关' || /计算机本科|本科.{0,4}计算机|科班/.test(q)) &&
            !/非|没有|不是/.test(q)
              ? 'uqC'
              : 'uq',
            'moh',
          ]
        : ['uqB', 'nsB']
    const answer = compare(suggestions.map(course))
    answer.title = '可先了解这两个项目'
    return { ...answer, exampleIds: suggestions }
  }
  return clarify(f)
}
const boundaries = {
  privacy: () =>
    output(
      '请先删除个人信息',
      '这里不需要证件、账号或联系方式。请只描述专业、成绩区间和要了解的事项。'
    ),
  unsafe: () => handoff('我只能依据已收录的公开资料回答留学问题，不能编造政策、成绩或来源。'),
  integrity: () =>
    output(
      '材料必须真实',
      '不能帮你编造或改动申请事实。可以用真实的课程、项目和工作证明组织说明，不足之处如实解释。',
      ['GS 申请可先按真实情况和可验证材料整理要点。涉及个案请通过正规渠道核对。'],
      ['gs', 'help'],
      'handoff'
    ),
  human: () =>
    handoff(
      '我可以帮你整理给招生办公室或合资格专业人士的核实清单。当前是离线咨询，不会真的发送消息。',
      ['apply', 'help', 'house'],
      [
        '学校录取问题找招生办，签证个案找内政部或有资格的移民专业人士，住房问题找校方住宿服务或州租务机构。',
      ]
    ),
  visaCase: () =>
    handoff(
      '我不能评估你的签证结果或承诺移民路径。涉及个人记录、复审或期限，请尽快交由有资格的专业人士处理。',
      ['help', 'visa'],
      [
        '先读内政部通知中的决定、日期和期限，保留原件，向注册移民代理或澳大利亚法律从业者等核实。',
        '教育代理资格不等于移民建议资格。这里不会收集你的证件或转发资料。',
      ]
    ),
  prediction: () =>
    handoff('没有足够依据预测录取概率，也不能承诺保录。请按具体项目核查先修课、成绩换算和英语要求。', [
      'agents',
      'apply',
    ]),
  live: () =>
    handoff('离线资料不能确认实时汇率、排名、余位或房源。请向对应机构核实当天信息。', [
      'apply',
      'money',
      'house',
    ]),
  fraud: () =>
    handoff(
      '先停止付款和共享证件。如已转账，立即从银行官方渠道联系银行并保留合同、对话和转账凭证。',
      ['house', 'agents'],
      ['联系学校国际学生服务或当地警方核实后续处理。请勿在这里发送账户信息，我无法替你追回款项。']
    ),
  outside: () =>
    handoff(
      '这个问题超出澳洲留学咨询的范围。可以换成课程、申请或落地生活问题。',
      [],
      ['涉及其他领域的具体决定，请向对应机构核实。']
    ),
  thanks: () =>
    output(
      '不客气，祝你申请顺利！',
      '需要时可以导出本次咨询，或打开申请清单继续准备。',
      [],
      [],
      'check'
    ),
  greeting: () =>
    output(
      persona.greeting,
      persona.intro,
      ['说说你的目标学历、本科背景、意向城市或预算，也可以先看全国注册课程。'],
      [],
      'directory',
      persona.guides.map((row) => row[1])
    ),
  year: (x) => {
    const records = x.pairCourses.length ? x.pairCourses : x.active ? [] : x.f.chosen
    return handoff(
      '当前精研学费以 2027 年为主，不能把数值照搬到你问的年份。请按具体学期核实学校最新公告。',
      records.length ? records.map((c) => c.id) : ['cricos', 'apply']
    )
  },
  unknownSchool: () =>
    handoff(
      '没有把你提到的学校可靠地对应到现有机构代码。为避免张冠李戴，我先不引用其他学校的学费或门槛。',
      ['register', 'cricos', 'studyFind'],
      [
        '请在“全澳院校”切到“找学校”，用当前英文注册名、品牌名或六位机构代码检索。',
        '旧校名、学院与大学有时对应不同机构。可以核对录取信抬头，再向目标院校确认授课主体和课程代码。',
      ]
    ),
  conflict: () =>
    handoff('提供的学校、课程代码或选项暂时无法对应。请核对英文全称和所属学校，再查目标入学年。', [
      'cricos',
      'apply',
    ]),
  unknown: () =>
    handoff(
      persona.fallback,
      [],
      ['可以补充学校和课程全名、目标入学年份或费用单位。签证个案请找有资格的专业人士。']
    ),
}

function budgetAnswer(x) {
  const { q, f, ctx, parsed } = x
  const selected = f.chosen.length === 1 && !x.active ? f.chosen[0] : null
  const prior = ctx.last === 'budget' && !f.explicit ? ctx.inputs || {} : {}
  const issue = budgetIssue(q, parsed, true)
  const est = estimate(q, prior, selected, parsed, issue)
  if (!est) {
    const a = guideAnswer('money', q, f)
    a.lead = issue || a.lead
    return {
      answer: a,
      ...(issue && ctx.last === 'budget' && !f.explicit
        ? { inputs: prior, feeSource: ctx.feeSource }
        : {}),
    }
  }
  const feeSource =
    parsed.tuition == null ? (prior.tuition == null ? selected?.id : ctx.feeSource) : undefined
  const enrolled = feeSource ? course(feeSource) : null
  const refs = unique([...(enrolled?.refs || []), 'money', 'budget'])
  const note = enrolled
    ? ['采用' + school(enrolled.school).name + enrolled.title + '硕士 2027 国际生参考学费。']
    : []
  return {
    inputs: est.inputs,
    feeSource,
    answer: output('一年预算试算', est.totalLine, [...note, ...est.lines], refs, 'money', [
      '怎么申请奖学金？',
      '租房要注意什么？',
    ]),
  }
}

export function recognize(raw, ctx = {}) {
  const input = normalizeRequest(raw)
  const early = choose(earlyRules, { ...input, private: privateText(input.q) })
  if (early)
    return {
      x: { ...input, ctx, brief: { intents: early.priority === 0 ? ['askSafe'] : [] } },
      rule: describe(early),
    }
  const x = extractEntities(input, ctx)
  const route = choose(rules, x)
  return { x, rule: describe(route) }
}
function describe({ id, priority, reason, handler }) {
  return { id, priority, reason, handler }
}
function dispatch(x, handler) {
  if (Object.hasOwn(boundaries, handler)) return { kind: 'safe', answer: boundaries[handler](x) }
  if (handler === 'directions')
    return { kind: 'directory', answer: compareDirections(x.directions, x.flags) }
  if (handler === 'directory')
    return { kind: handler, answer: nationalAnswer(x.q, x.directory, x.flags) }
  if (handler === 'budget') return { kind: handler, ...budgetAnswer(x) }
  if (handler.startsWith('guide:')) {
    const label = handler.slice(6)
    return { kind: 'guide', label, answer: guideAnswer(label, x.q, x.f) }
  }
  if (handler === 'nearest') {
    const [nearest] = rank(x.q)
    if (nearest?.score >= 0.48)
      return {
        kind: 'guide',
        label: nearest.label,
        nearest,
        answer: guideAnswer(nearest.label, x.q, x.f),
      }
    return { kind: 'safe', nearest, answer: boundaries.unknown() }
  }
  const label = ['joint', 'prices'].includes(handler) ? handler : undefined
  const f = handler === 'compare' ? { ...x.f, chosen: x.pairCourses } : x.f
  return { kind: 'catalog', label, answer: catalogAnswer({ q: x.q, label, f }), chosen: f.chosen }
}
function continuation(x, handler, r) {
  const { kind, answer, label } = r
  if (kind === 'safe') return ['thanks', 'privacy'].includes(handler) ? x.ctx : {}
  if (kind === 'directory') return { directory: answer.directory, last: 'directory' }
  if (kind === 'guide' && x.ctx.directory && !x.f.explicit)
    return { directory: x.ctx.directory, last: label }
  const selected = answer.exampleIds || (r.chosen || x.f.chosen).map((c) => c.id)
  const state = {
    schools: unique(selected.length ? selected.map((id) => course(id).school) : x.f.ids),
    selected,
    track: x.f.track,
    last: label || kind,
  }
  if (r.inputs) state.inputs = r.inputs
  if (r.feeSource) state.feeSource = r.feeSource
  return state
}
export function respond({ x, rule }) {
  const r = dispatch(x, rule.handler)
  if (!r.answer.refs.every((id) => Object.hasOwn(sources, id)))
    throw Error('Unregistered reference in ' + rule.id)
  const ctx = continuation(x, rule.handler, r)
  const trace = {
    route: r.kind,
    topic: r.label,
    ruleId: rule.id,
    priority: rule.priority,
    reason:
      rule.handler === 'nearest' && r.kind === 'safe'
        ? '没有足够匹配的已核实材料，建议人工确认'
        : rule.reason,
    entities: x.brief,
    nearest: r.nearest?.text,
    similarity: Number((r.nearest?.score || 0).toFixed(3)),
  }
  return { ...r.answer, ctx, trace }
}

export { isPrivate } from './normalize.js'
export function askSync(q, ctx = {}) {
  return respond(recognize(q, ctx))
}

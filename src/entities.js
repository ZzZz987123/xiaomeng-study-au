import { courses, course, unique } from './knowledge.js'
import {
  coreIds,
  providerCodes,
  providerIndex,
  matchPlace,
  row,
  detectSubject,
  detectLevel,
  detectRegion,
} from './registry.js'
import { studyYears } from './normalize.js'
import { amounts } from './budget.js'

const coreByProvider = new Map(Object.entries(coreIds).map(([id, code]) => [code, id]))
const corePositions = Object.fromEntries(
  Object.entries(coreIds).map(([id, code]) => [id, providerIndex(code)])
)
const clean = (t) => t.replace(/[\s()（）,、.–-]/g, '')
const catalog = courses.map((c) => ({
  c,
  code: c.code ? new RegExp('(?<![a-z0-9])' + c.code + '(?![a-z0-9])', 'i') : null,
  name: clean(c.title + '硕士'),
  english: clean(c.en.toLowerCase()),
}))
const tech =
  /计算硕士|计算机|信息技术|电脑科学|应用人工智能|ai硕士|转码|程序员|编程|码农|(?:^|[^a-z])(?:it|cs|mit|mcs)(?![a-z])|comput(?:ing|er science)|information technology/
const business = /accounting|商科|商业|管理(?:学|硕士)?|commerce|management|business|商学|会计|商学院/
const request =
  /想读|想学|想转|想申请|打算读|跨申|转读|要申|能申|可以申|改为|改成|换成|转(?=it|cs|计算机|商科)|申请(?=[^?？]*(?:it|计算机|商科|硕士|商业|管理|会计|护理|幼教))/
const ordinal = /第([一二三123])(?:项|个|所|门|条)/
const courseCode = /(?<![a-z0-9])\d{6}[a-z0-9](?![a-z0-9])/gi
const followPattern =
  /这个|那个|这几|第[一二三123]个|它|同校|学费|另一个|条件|雅思|英语|年限|多久|认证|要求|材料|学制|怎么样|换成|换到|有哪些|代码|课程|语言|截止|开学|呢|哪个|还有|分数|费用|一共|比较|第一项|校区|对比/
const compareConnector = /还是|以及|和|与|、|对比|比较|\bvs\.?\b|相比/i
const scopePattern =
  /全部课程|全澳|全国院校|全国课程|注册课程|所有学校|所有专业|所有大学|全学科|八大以外|除了八大|专业目录|cricos查询|大学名单|全澳洲/
const studyQuery =
  /专业|学校|院校|课程|申|读|学科|大学|院系|择校|入学|学制|选校|本科|硕士|博士|查|代码|费用|学费|语言|雅思|条件|要求|背景|比较|对比|有哪|推荐|资格|认证|能去|分数|途径|怎么|哪些|什么|项目|几周|多久|多少钱|换成|改成|转专业|方向|college|university|master|bachelor|diploma/i

function targetText(text) {
  // The school and applicant's old major can precede the target subject.
  const tail = text.split(request).at(-1) || text
  const target = (
    /^(?:请|吗|呢|什么|吗[?？]|请吗|请呢|请条件|请材料|请要求)?[?？]?$/.test(tail) ? text : tail
  ).replace(/(?:我|我的)?本科(?:是|学的|读的|专业是).{1,12}?[，,。]/g, '')
  return target
    .replace(/(?:我|我的)?本科.{0,14}?(?:想去|打算去|想要|要去|想申|去澳洲读)/, '')
    .replace(/(?:非计算机本科|计算机本科(?!$)|本科专业为.{1,7}[，,])/g, '')
    .replace(
      /((?:it|信息技术|计算机)(?:硕士)?)(?:对|要学|需要|学什么|要什么|要求).*(?:数学|编程)/i,
      '$1'
    )
}
function subjectText(target) {
  // Do not mistake a language requirement or document translation for a new major.
  return target.replace(
    /英语(?=成绩|门槛|最低|豁免|要求|考|水平|要多少|分数|需要|小分|条件|几分|怎么样|呢|[?？]|$)|申请材料|材料清单|(?:文件|材料|成绩单)(?:要|需要)?翻译|翻译公证/g,
    ''
  )
}
function inferTrack(target) {
  if (/转it|转码|转计算机|转信息技术/.test(target)) return '计算机'
  if (business.test(target)) return '商科'
  if (tech.test(target)) return '计算机'
}
function pickWithin(id, track, target, previous) {
  const options = courses.filter((c) => c.school === id && c.track === track)
  if (options.length < 2) return options
  if (previous.length === 1 && previous[0].school === id && !inferTrack(target)) return previous
  const cs = /计算机科学|\b(?:cs|mcs)\b|computer science/.test(target)
  return [course(cs && !/\bit\b|信息技术/.test(target) ? 'uqC' : 'uq')]
}
// Match the complete English degree. "Master of Business Analytics" must never
// inherit the verified Master of Business price merely because it shares a prefix.
function degreeName(text) {
  const m =
    /\b(?:master|bachelor|doctor|graduate certificate|graduate diploma|diploma|certificate [ivx]+) (?:of|in) [a-z][a-z0-9 &/()'.,-]*/.exec(
      text
    )
  if (!m) return ''
  return m[0]
    .split(
      /[,?]|\s+(?:for|at|fees?|tuition|costs?|entry|admission|requirements?|scholarships?|application|ielts|international students?|deadline|how|vs|in 20\d\d|20\d\d)\b/i
    )[0]
    .trim()
}
const unverifiedName =
  /工商管理|商业管理|教育管理|项目管理|工程管理|财务管理|风险管理|资产管理|酒店管理|信息管理|旅游管理|市场管理|管理科学|人力资源管理|物流管理|供应链管理|健康管理|公共管理|艺术管理|航空管理|体育管理|专业会计|职业会计|国际商业|商业分析|国际商务|科技管理|创业管理/
function unrecognizedProvider(text, locations) {
  if (locations.length) return false
  if (/南澳大学|南澳大利亚大学|university of south australia|\bunisa\b/i.test(text)) return true
  const match = text.match(/([\u4e00-\u9fff]{2,12})(?:大学|理工学院)/)
  if (!match || /双非|非双一流|国内高校|普通本科|名牌大学|好大学|澳洲高校/.test(match[0])) return false
  const stem = match[1].replace(
    /^.*(?:打算|想申|想去|想读|申请|听说|咨询|比较|对比|澳洲|请问|准备去|帮我查|查一下|想了解|了解|我在|我要去)/,
    ''
  )
  return (
    !!stem &&
    !/(?:澳大利亚|八大|所有|海外|澳洲|全国|全澳|国内|国外|本科|研究生|读|各|的|好|几所|什么|哪些|哪个|多少|哪个|哪所|本地|公立|私立|可以|如何|一个|一所|这所|申请|上|有|很多|排名|包括|目标|普通|推荐|非八大|合作|入学|到|去|选择|念|转|毕业|一流|其他|相关|高校|学校|那所|专科|部分|顶尖|其它|那些)$/.test(
      stem
    )
  )
}
function parseProgram(text, ctx = {}, inherit) {
  const backgroundEnd =
    /(?:本科毕业于|本科就读于|本科在|来自|毕业于).{1,26}?(?:想申请|想申|准备申请|申请|打算去|想去|想读|想学)/.exec(
      text
    )
  const where = backgroundEnd ? text.slice(backgroundEnd.index + backgroundEnd[0].length) : text
  const locations = matchPlace(where)
  const idsFromText = unique(locations.map((i) => coreByProvider.get(providerCodes[i])).filter(Boolean))
  const other = locations.some((i) => !coreByProvider.has(providerCodes[i]))
  const target = targetText(text)
  const normalized = clean(target)
  const degree = degreeName(target)
  const coded = catalog.filter((t) => t.code?.test(text)).map((t) => t.c)
  const previous = (ctx.selected || []).map(course).filter(Boolean)
  const ids = coded.length
    ? unique(coded.map((c) => c.school))
    : idsFromText.length
      ? idsFromText
      : other
        ? []
        : inherit
          ? [inherit]
          : ctx.schools || []
  const named = catalog
    .filter(
      ({ c, name, english }) =>
        ids.includes(c.school) &&
        ((normalized.includes(name) && !unverifiedName.test(target)) ||
          (degree && clean(degree) === english))
    )
    .map((t) => t.c)
  const exact = coded.length ? coded : named
  const track = exact[0]?.track || inferTrack(target) || ctx.track
  const implied = ids.flatMap((id) => pickWithin(id, track, target, previous))
  const chosen = exact.length
    ? exact
    : !locations.length && !inferTrack(target) && previous.length
      ? previous
      : implied
  const incompatibleTitle =
    coded.length === 1 &&
    (named.some((c) => c.id !== coded[0].id) ||
      (!!degree && clean(degree) !== clean(coded[0].en.toLowerCase())))
  const unexpectedCode = !!(
    locations.length &&
    !coded.length &&
    /(?:大学|昆大|墨大|悉大|新南|\buq\b|\bunsw\b|项目代码|专业代码|课程代码)\s*(?!20\d\d\b)\d{4,5}(?![a-z0-9]|年|澳元|刀)/i.test(
      text
    )
  )
  const conflict =
    incompatibleTitle ||
    unexpectedCode ||
    (coded.length > 0 && (other || idsFromText.some((id) => !ids.includes(id))))
  return {
    target,
    degree: exact.length ? '' : degree,
    unknownSchool: unrecognizedProvider(where, locations),
    locations,
    ids,
    track,
    other,
    chosen,
    conflict,
    coded,
    exact: exact.length > 0,
    explicit: locations.length > 0 || coded.length > 0,
    matched: coded.length > 0,
    background: ctx.background || '',
  }
}

function compareParts(text, ctx) {
  const empty = { pairCourses: [], directions: [] }
  if (!compareConnector.test(text)) return empty
  const parts = text
    .split(compareConnector)
    .map((t) => t.trim())
    .filter(Boolean)
  if (parts.length < 2 || parts.length > 3) return empty
  const groups = []
  for (const part of parts) {
    const p = parseProgram(part, {}, groups.at(-1)?.chosen?.[0]?.school)
    groups.push({ ...p, part })
  }
  const isProfile = (g) =>
    !g.other &&
    !g.conflict &&
    g.chosen.length === 1 &&
    (g.exact ||
      (!g.degree &&
        /计算机|信息技术|商科|\b(?:it|cs)\b/i.test(g.part) &&
        !/金融|工程管理|商业分析|数据科学|护理|医学|教育|法学|软件工程|会计/.test(g.part)))
  if (groups.every(isProfile)) {
    const pairCourses = groups.map((g) => g.chosen[0])
    if (new Set(pairCourses).size === pairCourses.length) return { ...empty, pairCourses }
  }
  if (!/哪些更|对比|相比|比较|怎么选|哪[个门所种]|谁更|区别|适合|还是|\bvs\b/.test(text)) return empty
  const directions = groups.map((g) => {
    const c = g.exact ? g.chosen[0] : null
    const subject = detectSubject(subjectText(g.target))
    const ids = g.locations.length ? g.locations : c ? [corePositions[c.school]] : []
    return {
      ids,
      key: subject?.key || '',
      label: c ? c.title : subject?.label || g.degree || '',
      text: c?.en || g.degree || '',
      level: detectLevel(g.target),
      region: detectRegion(g.part),
      codes: [],
    }
  })
  if (
    directions.some((d) => !d.label) ||
    groups.some((g) => /本科(?:是|学的|专业是|读的)|之前学|专业背景|原专业/.test(g.part))
  )
    return empty
  const specified = directions.filter((d) => d.ids.length)
  const shared = specified.length === 1 ? specified[0].ids : ctx.directory?.ids || []
  const level = directions.find((d) => d.level)?.level || ctx.directory?.level || ''
  for (const d of directions) {
    if (!d.ids.length) d.ids = shared
    d.level ||= level
  }
  if (
    new Set(directions.map((d) => [d.key, d.label, d.level, d.ids.join(',')].join('|'))).size !==
    directions.length
  )
    return empty
  return { ...empty, directions }
}

const cities = {
  悉尼: 'NSW',
  墨尔本: 'VIC',
  布里斯班: 'QLD',
  珀斯: 'WA',
  堪培拉: 'ACT',
  阿德莱德市: 'SA',
  霍巴特: 'TAS',
  达尔文市: 'NT',
}
function localScope(q, f, filter, prev, all) {
  const city =
    !f.locations.length && !filter.codes.length && Object.keys(cities).find((c) => q.includes(c))
  if (city && !detectRegion(q)) {
    filter.city = city
    filter.region = cities[city]
  } else if (!all && !f.locations.length && !detectRegion(q) && !filter.codes.length && prev?.city)
    filter.city = prev.city
  if (!filter.ids.length && !filter.codes.length) {
    filter.excludeCore =
      /非八大|八大(?:之|以)?外|除了?八大|不要八大|不读八大|不考虑八大/.test(q) ||
      !!(!all && prev?.excludeCore)
    filter.tafe = /\btafe\b/i.test(q) || !!(!all && prev?.tafe)
  }
}
function directoryState(text, f, prev, subject, level, region, codes, all) {
  const keep = prev && !all && !/重新|换个方向|不考虑/.test(text)
  const last = keep ? prev : {}
  const browseSchool = /有哪些专业|所有专业|全部专业|开设什么|哪些专业/.test(text)
  const changedSchool = f.locations.length && !f.locations.some((i) => last.ids?.includes(i))
  const follow =
    prev &&
    !f.matched &&
    (followPattern.test(text) ||
      /哪些学校|哪些院校|学校好|选校|推荐|找学校|看学校|我的背景|如何申请|怎么申|哪些能选|能读什么/.test(
        text
      ) ||
      level ||
      region ||
      f.locations.length)
  const ids = f.locations.length
    ? f.locations
    : last.ids || (!all ? f.ids.map((id) => corePositions[id]).filter((i) => i >= 0) : [])
  const query = {
    ids,
    key: subject?.key || (browseSchool ? '' : last.key) || '',
    label: subject?.label || (browseSchool ? '' : last.label) || '',
    level: level || last.level || '',
    region: region || (changedSchool ? '' : last.region) || '',
    codes: [],
    text: f.degree || (!subject && !level && !f.locations.length ? last.text : '') || '',
  }
  if (codes.length)
    return { filter: { ids: [], key: '', level: '', region: '', label: '', codes }, needed: true }
  if (keep && !browseSchool && !subject && !level && !region && !f.locations.length)
    query.codes = last.codes || []
  const subjectWanted = subject && (studyQuery.test(text) || text.length < 12 || f.locations.length)
  const outside = !!subjectWanted && !['02', '0201', '08'].includes(subject.key)
  const browseOnly =
    subject &&
    !f.ids.length &&
    !prev &&
    (text === subject.word || /查找|列表|哪些院校|哪几所|提供.{0,4}课程|哪些学校|哪些大学/.test(text))
  const schoolSearch =
    f.locations.length &&
    (!f.track || f.other) &&
    /有哪些|开设|有什么|学科|课程列表|介绍|查学校|学校信息|读本科/.test(text)
  const nonMaster =
    level &&
    level !== '硕士' &&
    level !== '授课型硕士' &&
    !(
      f.matched &&
      level === '本科' &&
      /本科(?:专业|背景|是|读的|学的|能申)|(?:接受|排除|要求).{0,10}本科/.test(text)
    ) &&
    !/(?:非计算机本科|本科(?:是|读的|学的|毕业|背景|为).{0,12}(?:申请|转读|读研|能申)|本科.{0,6}(?:想读研|跨申|转专业申)|高考|专升硕)/.test(
      text
    )
  const needed = !!(
    f.other ||
    f.degree ||
    all ||
    outside ||
    schoolSearch ||
    browseOnly ||
    browseSchool ||
    follow ||
    (nonMaster && (ids.length || subject || region)) ||
    (region && (level || /院校|学校|大学|课程|专业|有哪些/.test(text))) ||
    (/(?:^|cricos\s*)[0-9]{5}[a-z](?![a-z0-9])/.test(text) && ids.length) ||
    (!f.ids.length && subject && /哪些大学|学校推荐|学校开设|哪些学校/.test(text))
  )
  return { filter: query, needed, nonMaster: !!nonMaster, outside }
}

export function extractEntities(input, ctx = {}) {
  const { lower: q, compact } = input
  const f = parseProgram(q, ctx)
  const { pairCourses, directions } = compareParts(q, ctx)
  const subject = detectSubject(subjectText(f.target))
  if (
    f.coded.length === 1 &&
    subject &&
    /硕士|博士|专业|master/.test(f.target) &&
    !/(?:本科|背景|跨专业|原专业|之前|学过|先修|要求.{0,3}(?:数学|英语))/.test(f.target)
  ) {
    const c = f.coded[0]
    const allowed =
      c.track === '计算机'
        ? ['02', '0201', ...(c.id === 'au' ? ['020119'] : [])]
        : ['08', '0803', ...(c.id === 'auB' ? ['0801'] : [])]
    if (!allowed.includes(subject.key)) f.conflict = true
  }
  const level = detectLevel(f.target),
    region = detectRegion(q)
  const years = studyYears(q)
  const reference = ordinal.exec(q)
  const refIndex = reference ? '一二三123'.indexOf(reference[1]) % 3 : -1
  const rawCodes = unique(
    (q.match(courseCode) || [])
      .map((t) => t.toUpperCase())
      .filter((c) => /[A-Z]$/.test(c) || c.startsWith('0') || q.includes('cricos'))
  )
  const cricos = rawCodes.filter((k) => row(k))
  if (refIndex >= 0 && ctx.directory?.shown?.[refIndex] && !cricos.length)
    cricos.push(ctx.directory.shown[refIndex])
  if (refIndex >= 0 && ctx.selected?.[refIndex] && !f.explicit)
    f.chosen = [course(ctx.selected[refIndex])]
  const all = scopePattern.test(q)
  const directory = directoryState(q, f, ctx.directory, subject, level, region, cricos, all)
  localScope(q, f, directory.filter, ctx.directory, all)
  if (
    directory.filter.excludeCore ||
    directory.filter.tafe ||
    (directory.filter.city && (subject || level)) ||
    directions.length
  )
    directory.needed = true
  const flags = {
    askFee: /学费|费用|多少钱|贵不贵|收费|tuition|fees?/.test(q),
    askEnglish: /雅思|英语|语言|小分|ielts|pte|托福|toefl|豁免/.test(q),
    askMaterials: /材料|文件|成绩单|证明|大纲|公证/.test(q),
    askDeadline: /截止|几号|ddl|哪天|来得及|申请时间|开学|入学时间|deadline/.test(q),
    askPathway: /本科直入|高考|预科|衔接|专升硕|语言班/.test(q),
    askCompare: pairCourses.length > 1 || /对比|比较|怎么选|区别|相比|哪个好|\bvs\b/.test(q),
    askGuide: /指南|如何|怎么|流程|清单/.test(q),
    askDirectory: directory.needed,
    askSafe: false,
    askMoney:
      /预算|生活费|总共|月租|周租|房租|每周.*租|汇率|人民币|生活成本|开销|花销|吃住|一年.{0,5}多少钱/.test(
        q
      ),
    askEntry: /要求|录取|入学|条件|分数|均分|申请|能申|门槛|学分|gpa|背景|先修|学制|专业|校区/.test(q),
  }
  const parsed = amounts(input.q, true)
  const numeric = Object.keys(parsed).length > 0
  const wantsDetail = flags.askFee || flags.askEnglish || flags.askDeadline || flags.askEntry
  const active = !!(
    directory.needed &&
    (!f.exact || f.other || directory.nonMaster || all || cricos.length || directions.length)
  )
  const profileMatch = !!(f.chosen.length && !active && !f.conflict)
  const explicitYear = years.some((y) => y !== 2027)
  return {
    ...input,
    f,
    ctx,
    subject,
    level,
    region,
    years,
    cricos,
    flags,
    pairCourses,
    directions,
    directory,
    all,
    active,
    numeric,
    parsed,
    wantsDetail,
    profileMatch,
    explicitYear,
    unknownCode:
      (!cricos.length &&
        !f.coded.length &&
        /(?:课程|项目|专业)(?:代码|编号)\s*[:：]?\s*[a-z0-9-]{4,}/.test(q) &&
        !subject) ||
      rawCodes.length > cricos.length ||
      cricos.some((code) => f.locations.length && !f.locations.includes(row(code)[1])),
    unresolvedChoice: refIndex >= 0 && !!ctx.directory && !ctx.directory.shown?.[refIndex],
    brief: {
      schools: unique(
        (active ? directory.filter.ids : f.locations)
          .map((i) => providerCodes[i])
          .concat(
            active
              ? cricos.map((c) => providerCodes[row(c)[1]])
              : f.ids.map((id) => coreIds[id]).filter(Boolean)
          )
      ),
      programs: (pairCourses.length ? pairCourses : active ? [] : f.chosen).map((c) => c.id),
      courseCodes: f.coded.map((c) => c.code),
      cricos: directory.filter.codes,
      discipline: directions.length
        ? directions.map((d) => d.label).join('、')
        : (active ? directory.filter.label : subject?.label || f.track) || '',
      level: active ? directory.filter.level : level,
      region: active ? directory.filter.region : region,
      years,
      budget: Object.keys(parsed),
      intents: Object.keys(flags).filter((k) => flags[k]),
    },
  }
}

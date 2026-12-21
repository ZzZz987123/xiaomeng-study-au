import { providerCodes, findRows, samples, nameOf, fmt, meta } from './registry.js'
import { output, unique, topic } from './knowledge.js'
const tips = {
  '01': '区分授课、实验与研究路径。列出数学、化学、生物或实验训练的课程大纲，研究方向再核对课题组与导师。',
  '02': '把入门转专业和进阶方向分开。核对编程、算法、数学先修及本科专业限制，比较时先看必修课和实习安排。',
  '03': '先确定工程分支和本科先修课。想走职业认证路径时，按课程、校区和入学年查 Engineers Australia，不能只看学校名称。',
  '04': '区分建筑设计、城市规划、建造管理和建筑师路径。逐校核对作品集规格、设计工作室先修及职业认证。',
  '05': '区分实验室、农场实践与环境管理。核对科学背景、实地教学地点、交通和野外实践开支。',
  '06': '先明确是否已有执业资格。区分初始资格课程和在职进修，逐项核对先修、英语单项、临床实习和专业注册要求。',
  '07': '教育研究与初始教师培养用途不同。先定任教学段和学科，再让学院核对本科修课、实践安排及对应认证。',
  '08': '比较普通入门、相关背景进阶及职业转换路径。按本科先修、学制、实习及职业认证要求筛选，别只比较一年学费。',
  '09': '同一领域可能有专业执业与学术研究两条路。确认学位用途、前置学分、实习与认可机构，尤其留意课程所在州。',
  10: '先核对作品集、试演或写作样本的格式、件数、截止日期和版权要求，再看工作室资源与器材成本。',
  11: '区分职业实操与管理课程。核对证书层级、实训地点、设备和材料费用、实践安排及升读协议。',
  12: '明确是中小学、衔接还是技能课程。核对年龄、英语、监护与升读条件。衔接课程不自动保证进入目标学位。',
}
const specialties = [
  [
    '0603',
    '护理请先说明你是首次学习护理，还是已持护士资格想进修。先核对是否面向初学者，再查 Ahpra 的认可课程、英语注册条件和临床实习要求。',
    ['ahpra'],
  ],
  [
    '060',
    '医学健康类先核对前置学科、入学考试或面试要求。若目标职业受监管，请逐项查询认可课程和注册条件。',
    ['ahpra'],
  ],
  [
    '0617',
    '康复治疗方向要核对解剖学、生理学等先修与实习要求。按具体职业核实注册机构，不能用相邻职业的条件替代。',
    [],
  ],
  [
    '090701',
    '区分普通心理学学习与执业路径。带上已有心理学学分和研究训练，分别核对 APAC 认证阶段及 Ahpra 注册要求。',
    ['apac', 'ahpra'],
  ],
  [
    '090501',
    '首次取得社工资格和已有资格后进修是两条路线。重点核对 Qualifying 标识、社会科学学分、实习安排和 AASW 认证。',
    ['aasw'],
  ],
  [
    '0909',
    '先确认目标是法律研究还是在当地执业。JD、LLB 与 LLM 作用不同，应向目标州的法律准入机构核实课程与实践要求。',
    [],
  ],
  [
    '0701',
    '先确定幼儿、小学或中学学段。中学方向请准备本科课程大纲并核对任教学科；幼教另向 ACECQA 核查认可范围。',
    ['aitsl'],
  ],
  [
    '0401',
    '建筑学与规划专业不可互换。若目标是建筑师方向，按 AACA 清单复核具体学位，另查作品集、工作室学分及后续注册要求。',
    ['aaca'],
  ],
  [
    '0315',
    '航空工程、飞行训练和无人机操作不是同一路径。确认培养目标、设备实训和另需取得的操作资质。',
    ['ea'],
  ],
  ['0801', '会计转专业先看课程是否对已有会计背景设限。职业认可需要按具体课程与修课组合核对。', []],
  ['*data', '数据方向先看统计、线性代数和编程要求，再比较项目偏数据建模、系统实现还是商业决策。', []],
  [
    '*drone',
    '无人机方向可分别查飞行操作、航空工程和遥感测绘。学位、设备实训与飞行许可需要分开确认。',
    [],
  ],
]
export function guidance(key = '') {
  const spec = specialties.find(([prefix]) => key.startsWith(prefix))
  return spec
    ? [spec[1], spec[2]]
    : [
        tips[key.slice(0, 2)] ||
          '先核对课程大纲、先修课和学习层级。同名方向可能分属不同学院，入学条件请按项目逐项确认。',
        key.startsWith('03') ? ['ea'] : key === '07' ? ['aitsl'] : [],
      ]
}
export function nationalAnswer(q, { filter }, flags) {
  const rows = findRows(filter)
  const picks = samples(rows, filter)
  const selectedIds = filter.ids.map((i) => providerCodes[i])
  const noCourse = filter.ids.filter((i) => !rows.some((r) => r[1] === i))
  const selected = picks.map((r) => r[0])
  const k = filter.key || picks[0]?.[4] || ''
  const [tip, credit] = guidance(k)
  const refs = ['cricos', 'register', 'studyFind', ...credit]
  const askPrice = flags.askFee
  const askGate =
    flags.askEnglish ||
    flags.askDeadline ||
    /录取|均分|成绩|分数|条件|要求|门槛|几月|开学|能申|学分/.test(q)
  const scope = [filter.ids.map(nameOf).join('、'), filter.label, filter.level, filter.region]
    .filter(Boolean)
    .join(' · ')
  const title =
    scope || (picks.length === 1 ? nameOf(picks[0][1]) + ' · ' + picks[0][0] : '全澳院校与课程')
  const counts = new Set(rows.map((r) => r[1])).size
  const lines = []
  let lead = rows.length
    ? '匹配 ' +
      rows.length.toLocaleString('zh-CN') +
      ' 条国际生课程登记，涉及 ' +
      counts +
      ' 个机构代码。' +
      (rows.length > picks.length ? '下面是部分例子，不代表排名或录取建议。' : '')
    : '没有找到完全匹配的课程登记。这不能证明学校没有这个专业，方向也可能设在其他学位里。'
  if (!rows.length)
    lines.push(
      '去掉学历或州的限制，再用英文课程名检索。若是主修方向，请到学校手册核对 major 或 specialisation。'
    )
  if (noCourse.length)
    lines.push('当前条件下未匹配到 ' + noCourse.map(nameOf).join('、') + '。不会用其他学校的条件补齐。')
  for (const r of picks) lines.push(nameOf(r[1]) + ' · ' + r[2] + '\n' + fmt(r))
  if ((filter.key || filter.codes.length) && rows.length) lines.push(tip)
  if (/预算|人民币|万澳元/.test(q))
    lines.push(
      '你的预算需要和专业一起核算。请说明币种、每年还是全程、是否包含生活费，在“预算计算”中用目标学校的年学费和个人租金试算。'
    )
  if (askPrice || askGate) {
    lines.unshift(lead)
    lead = askGate
      ? '这项具体要求没有完整收录，其他项目的分数不能直接套用。请按下列课程代码向院校核实。'
      : '这些课程所问年份的逐项学费尚未入库。我可以给出注册信息，不能把登记费用当作当年学费。'
    if (askPrice)
      lines.push(
        '请用课程代码确认国际生学费是按学分、按学年还是全程计价，并核对必缴附加费。确认年学费后，我可以按周租和生活费算预算。'
      )
  }
  if (selectedIds.includes('00026A') && k === '0603') refs.push('usNursing')
  if (selectedIds.includes('00213J') && k === '02') refs.push('qutIT')
  if (selectedIds.includes('00116K') && k.startsWith('0701')) refs.push('melTeach')
  if (/材料|清单/.test(q)) {
    lines.push(topic('materials').lead)
    refs.push('apply')
  }
  if (!filter.level && !filter.codes.length)
    lines.push('你准备读本科、硕士还是其他层级？确定学历后，可以继续缩小范围。')
  else if (!filter.ids.length && !filter.codes.length)
    lines.push('可以补充目标学校或所在州。例如“只看维多利亚州”。')
  else if (filter.codes.length)
    lines.push('请用注册代码向招生办核对校区、入学季、先修和费用。不要发送个人证件。')
  lines.push(
    'CRICOS 快照 ' +
      meta.edition +
      '。登记周数不等于实际上课周数；已注册不保证本轮招生、职业认证或录取。'
  )
  const follow = picks.slice(0, 2).map((r, i) => '第' + (i + 1) + '个项目的要求呢？')
  if (!filter.level && !filter.codes.length) follow.push('只看硕士')
  else follow.push('申请材料怎么准备？')
  return {
    ...output(
      title,
      lead,
      lines,
      unique(refs),
      askPrice || askGate || !rows.length ? 'handoff' : 'directory',
      follow
    ),
    directory: { ...filter, shown: selected },
    matches: rows.length,
  }
}

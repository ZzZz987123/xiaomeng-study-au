import { courses, course, school, output, title, unique } from './knowledge.js'
import { num } from './budget.js'

// Contextual additions are anchored to the same sources as the question.
export function tailor(a, id, q, f) {
  const first = (text, key) => {
    a.details.unshift(text)
    a.refs = unique([...a.refs, key])
  }
  if (id === 'rent') {
    if (/悉尼|新州|新南威尔士|nsw/i.test(q) || f.ids.some((s) => ['us', 'ns'].includes(s))) {
      first(
        '悉尼所在的新州，普通住宅租约的押金上限为 4 周租金，预付租金最多 2 周。先确认租约类型，不要套到其他州。',
        'nsw'
      )
    } else if (/墨尔本|维州|维多利亚州|vic/i.test(q) || f.ids.some((s) => ['moh', 'mel'].includes(s))) {
      first('维州普通租赁可查 RTBA 押金托管和回执。学生住宿请先核实合同类型。', 'vic')
    }
    if (/多少钱|费用|价格|贵|租金|多少|预算/.test(q)) {
      a.lead = '租金要先分清整套、单间与是否包水电。离线资料无法报出当前空房价格。'
      first(
        '用周租 400 澳元举例，租 52 周是 20,800 澳元，月均约 1,733.33 澳元。用实际报价替换，别简单乘 4。',
        'budget'
      )
    }
  }
  if (id === 'grant') {
    if (f.ids.includes('ns'))
      first(
        'UNSW 的 International Student Award 页面列明 2026、2027 入学及 20% 学费支持，同时设有适用国籍、课程和申请条件。需先核对资格名单，不能假设自己适用。',
        'nsAward'
      )
    else if (!f.ids.length || f.ids.includes('uq'))
      first(
        '例如 UQ International Excellence Scholarship 对 2027 年符合条件的全日制国际生自动评估。获奖者每学期学费减免 25%，仍需满足录取条件、竞争性成绩及叠加限制。',
        'uqAward'
      )
  }
  if (id === 'money') {
    if (/布里斯班|昆大|昆士兰/.test(q) || f.ids.includes('uq'))
      first(
        '昆大估算布里斯班校外或学生住宿的学生每月约 1,326～3,739 澳元，已含房租等常见开支。不能再叠加同一笔房租。',
        'uqLife'
      )
    if (/墨尔本|蒙纳士|莫纳什/.test(q) || f.ids.includes('moh'))
      first(
        '蒙纳士 MUARC 住宿资料给出的合租例子从每周约 275 澳元起，地点和合同影响很大。仅作量级参考，请查所选校区的当天房源。',
        'melLife'
      )
    if (/悉尼/.test(q))
      first(
        '悉尼大学建议结合住宿类型、地段与离校距离核算。先确定校区，再从相同租期的三个有效房源取中间价，另计交通和账单。',
        'sydLife'
      )
    const budget = q.normalize('NFKC').match(/(\d+(?:\.\d+)?)\s*万(?!澳|刀|美元)/)
    if (budget) {
      const limit = Number(budget[1]) * 10000
      if (!/人民币|rmb|cny/i.test(q))
        a.lead = '先确认你说的 ' + budget[1] + ' 万是人民币还是澳元，是否包括学费。下面只按人民币演算。'
      const sample = f.chosen[0] || course('moh')
      first(
        '举例，按假设汇率 1 澳元兑 4.70 元人民币，' +
          num(limit) +
          ' 元人民币约合 ' +
          num(limit / 4.7) +
          ' 澳元。' +
          title(sample) +
          ' 2027 年参考学费为 ' +
          num(sample.fee) +
          ' 澳元，' +
          (limit / 4.7 > sample.fee
            ? '扣除学费余约 ' + num(limit / 4.7 - sample.fee) + ' 澳元，还要承担住宿、保险与生活费。'
            : '仅学费一项已达到或超过这笔预算。') +
          '汇率非实时，换用实际值再判断。',
        sample.refs.find((k) => k.includes('Fee') || k.includes('Page')) || sample.id
      )
    }
  }
  if (id === 'materials' && f.ids.includes('mel') && f.track === '计算机')
    first(
      '墨大信息技术 200 学分路径的材料清单提到编程课的详细大纲。写清学过的内容和考核，不能只交课程名称。',
      'melApply'
    )
  if (id === 'path' && /专升硕|专科|大专/.test(q)) {
    a.title = '专科学历需要单独评估'
    a.lead = '不能只按“专科”两个字判断能否申硕。现有项目列出的常见学士路径，不自动覆盖专科学历。'
    a.details = [
      '准备学历证书、修读年限、成绩单、工作经历和目标课程，询问学校是否认定等效学历，或是否有认可的衔接课程。',
      '如有本科衔接或学分减免方案，书面核对剩余学分、升读条件、总时间和总成本。',
    ]
    a.refs = ['path', 'credit', 'apply']
    a.action = 'handoff'
  }
  return a
}
export function prices(f) {
  const list = courses.filter((c) => !f.track || c.track === f.track).sort((a, b) => a.fee - b.fee)
  const cheapest = list.slice(0, 3)
  return {
    ...output(
      '按国际生年度参考学费初筛',
      '在已收录的' +
        (f.track || '硕士') +
        '项目中，按 2027 年首年或标准年度费用列出较低的三项。这里只比较学费，未考虑奖学金。',
      [
        ...cheapest.map((c) => title(c) + ' · ' + c.duration + ' · ' + num(c.fee) + ' 澳元'),
        '学制、授课负荷和城市房租会改变全程支出。选课前先查入学资格，再看总成本。',
      ],
      cheapest.flatMap((c) => c.refs.filter((k) => !k.endsWith('EN'))),
      'compare',
      cheapest.map((c) => school(c.school).name + c.title + '硕士 ' + c.code + ' 申请条件')
    ),
    exampleIds: cheapest.map((c) => c.id),
  }
}

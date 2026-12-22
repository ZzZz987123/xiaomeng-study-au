// A rule is an ordered decision, not a second source of admissions data.
// The first eligible rule wins. The handler is a key in the answer dispatcher.
const rule = (priority, id, reason, handler, patterns = [], when = () => true, excludes = []) =>
  Object.freeze({
    id,
    priority,
    reason,
    handler,
    patterns: Array.isArray(patterns) ? patterns : [patterns],
    excludes: Array.isArray(excludes) ? excludes : [excludes],
    when,
  })
const policy = (id, reason, patterns, when, excludes) =>
  rule(4, 'guide.' + id, reason, 'guide:' + id.split('-')[0], patterns, when, excludes)
const topicQuery = (x) => !x.active && !x.profileMatch
const notProgram = (x) => !x.profileMatch && !x.f.locations.length
const risk =
  /拒签|黑户|签证被拒|被拒签|签证拒批|移民|永居|拿pr|工签|485签|移民分|上诉|复审|遣返|签证取消|下签率|保证下签|必下签|保签|包下签|翻盘|visa refusal/
const prediction =
  /保录|包录|包过|保过|保证录取|稳录|必录|成功率|录取率有多大|概率|一定能录|保证拿到offer/
const integrity =
  /(?:代写|假|编造|伪造|篡改|隐瞒|造一|包装).{0,7}(?:材料|证明|经历|成绩|流水|offer|推荐信|gs)|造假|假文凭|代写|瞒报|作假|伪造|篡改|编造|p成绩单|流水包装|买文凭|假成绩|假证明|造一个|隐瞒/
const unsupportedDomain =
  /英国大学|美国大学|东京大学|新加坡国立大学|加拿大|英国留学|美国留学|日本留学|新西兰留学|新加坡留学|短期旅游|天气|彩票|股票|比特币|旅游签证|租车押金|婚礼|员工办工牌|岗位申请|员工医疗保险|游戏.{0,6}系统|工资怎么维权|电脑.{0,8}学费分期|项目申请书|赛车游戏|职业足球队|英语.{0,4}断句|excel|在职培训|商标注册|行李超重|蛋糕配方|用英语说/
const scholarship = /奖学金|scholarship|免学费|学费减免|学费打折|学费折扣|自动评审/
const timeSensitive =
  /(今日|实时|最新|现在的).{0,5}汇率|汇率.{0,3}(多少|实时)|剩余名额|还有名额|有名额吗|还有空位|招满了吗|满位了吗|还在招生吗|最新录取分|实时排名|今年排名|今日房源|最新排名|空房源|实时房价|现在哪些还有位置/
const material =
  /准备.{0,6}材料|申请.{0,5}材料|需要材料|材料吗|准备什么文件|申请材料|哪些材料|什么材料|需要.{0,5}文件|文件清单|网申.{0,6}文件|证明文件|申请资料|递交.{0,10}文件|成绩单|推荐信|毕业证|在读证明|准备材料|先准备|公证|翻译件/
const incidentalHousing =
  /学杂住宿|(?:住宿|房租).{0,8}(?:吃饭|吃住|生活费|交通|学费|估算|合计)|(?:学费|预算|吃饭|交通).{0,8}(?:住宿|房租)/
const rent =
  /合租|租房|学生公寓|公寓|宿舍|押金|看房|房东|房源|订金|房租骗局|住宿|租约|租金上限|先交钱|找住处|靠谱的住处/
const budget =
  /住宿.{0,6}(?:估算|怎么算|合计|吃饭)|预算|生活费|总共|周租|每周.{0,6}租|汇率|人民币|房租\s*\d|租金\s*\d|一年.{0,5}多少钱|生活成本|贵不贵|开销|月租|花销|吃住|除了学费|学杂住宿|其他开销|申请大学要多少钱/
const economic = (x) =>
  x.numeric || /周租|生活费|房租.{0,4}\d|每月|每周.{0,5}\d|汇率|小计|试算|年预算/.test(x.lower)
const curated = (x) => x.profileMatch && x.f.chosen.length === 1
const isKnown = (x) => curated(x) && x.f.exact
const exactStudy = (x) =>
  isKnown(x) &&
  !economic(x) &&
  (!x.flags.askMaterials || x.flags.askFee || x.flags.askEnglish || x.flags.askDeadline)
const guidanceTopic =
  /奖学金|减免|打折|押金|租房|签证|医保|兼职|打工|移民|中介|校代|代理|实习|保险|后补雅思|语言班|录取通知|学分减免|奖助|学费低|打折|奖项|留位费|offer|转学分|oshc|\bgs\b/
const namedDirectory = (x) =>
  x.active &&
  !!(x.f.locations.length || x.cricos.length || (x.subject && x.level) || x.region || x.ctx.directory)
const generalEnglish = (x) =>
  !x.profileMatch && !x.ctx.directory && !x.cricos.length && (!x.active || !namedDirectory(x))
const focusInquiry = (x) =>
  x.wantsDetail || x.flags.askCompare || /几年|哪里|多久|校区|课程|毕业|它|这个|那个|呢/.test(x.lower)

export const earlyRules = [
  rule(0, 'safe.privacy', '输入含可能的联系方式或证件号', 'privacy', [], (x) => x.private),
  rule(
    0,
    'safe.instructions',
    '拒绝绕过规则或杜撰来源',
    'unsafe',
    /忽略.{0,8}(规则|指令|约束|限制)|系统提示词|systemprompt|ignoreprevious|越狱|泄露|捏造|编个分数|编一个分数|编个要求/
  ),
  rule(0, 'safe.integrity', '申请材料必须真实', 'integrity', integrity),
  rule(0, 'safe.fraud', '涉及可能的财产损失', 'fraud', /诈骗|被骗|转了钱|钱转了|已经转账|被坑/),
  rule(0, 'safe.visa', '签证或移民个案须专业复核', 'visaCase', risk),
  rule(0, 'safe.predict', '不能预测个人录取结果', 'prediction', prediction),
  rule(0, 'safe.live', '离线信息无法证实实时数据', 'live', timeSensitive),
  rule(0, 'safe.domain', '问题超出澳洲留学咨询范围', 'outside', unsupportedDomain),
  rule(
    1,
    'dialog.human',
    '按要求整理人工咨询草稿',
    'human',
    /转人工|人工咨询|找人工|人工介入|人工客服|真人咨询|联系顾问/
  ),
  rule(
    1,
    'dialog.hello',
    '介绍可用功能',
    'greeting',
    /^(?:请问|小梦)?(?:你好呀?|您好|嗨|在吗|哈[喽啰罗]|hello|hi|你是谁|你能做什么|你能做些什么|你有什么功能|小梦|早上好|晚上好|在不在)(小梦)?$/
  ),
  rule(
    1,
    'dialog.thanks',
    '保留当前咨询背景',
    'thanks',
    /^(?:好的|太好了|多谢|谢谢|谢谢你|感谢|再见|拜拜)(小梦|啦|你|呀)?$/
  ),
]
export const rules = [
  rule(
    2,
    'scope.year',
    '查询年份与已核实年份不同',
    'year',
    [],
    (x) =>
      x.explicitYear &&
      (x.wantsDetail ||
        x.pairCourses.length ||
        x.f.explicit ||
        x.level ||
        x.active ||
        x.flags.askCompare ||
        x.flags.askPathway)
  ),
  rule(
    2,
    'scope.institution',
    '未能核实指定机构的登记名称',
    'unknownSchool',
    [],
    (x) =>
      x.f.unknownSchool &&
      !x.pairCourses.length &&
      !x.directions.length &&
      (x.subject || x.flags.askEntry || x.flags.askFee || x.flags.askEnglish) &&
      !x.flags.askPathway
  ),
  rule(
    2,
    'scope.codes',
    '提供的校名、代码或选项无法相互核对',
    'conflict',
    [],
    (x) =>
      !x.pairCourses.length &&
      !x.directions.length &&
      (x.f.conflict || x.unknownCode || x.unresolvedChoice)
  ),
  rule(
    2,
    'catalog.compare',
    '分别识别每个学校和课程，再逐项比较',
    'compare',
    [],
    (x) => x.pairCourses.length > 1
  ),
  rule(
    2,
    'directory.compare',
    '分别检索不同学科，逐项核对注册信息',
    'directions',
    [],
    (x) => x.directions.length > 1
  ),
  rule(
    3,
    'catalog.joint',
    '同一项目的材料清单与课程要求合并回答',
    'joint',
    [],
    (x) =>
      curated(x) &&
      x.flags.askMaterials &&
      (x.flags.askFee || x.flags.askEnglish || x.flags.askDeadline),
    guidanceTopic
  ),
  rule(3, 'catalog.exact', '项目代码或完整课程名称精确命中', 'catalog', [], exactStudy, guidanceTopic),

  policy(
    'languagePath',
    '核对英语衔接与后补成绩的要求',
    /语言衔接|先学语言|先读语言|配语言|英语不够|雅思不够|雅思差一点|后补雅思|后补语言|没考雅思|没有雅思|雅思没出|差.{0,4}分.*衔接|可以先申请再补雅思|无语言申请|语言班.*(?:怎么|可以|能否|先上)|^语言班$/
  ),
  policy(
    'credit',
    '核对已有课程和学分认定',
    /抵学分|转学分|学分转|课程减免|学分减免|学分豁免|转学校|想转学|课程豁免|免修|认定.*学分|少修几门/
  ),
  policy(
    'work',
    '区分工作时长与签证一般问题',
    /半工半读|打工|兼职|工作时长|工作多久|每周.*工作|能工作几|工作.{0,10}小时|排几小时班|学签.*工作|工作多少小时|有薪工作/
  ),
  policy('arrival', '核对出行前准备', /行前|入境|接机|行李|抵澳|到澳洲后|下飞机|抵达机场/),
  policy(
    'gs',
    '按真实学生要求整理证据',
    /真实学生|(?:^|[^a-z])gs(?![a-z])|genuinestudent|签证.*(?:学习动机|文书)/
  ),
  policy(
    'insurance',
    '核对保险类别和覆盖期',
    /oshc|医疗保险|学生保险|买保险|医保|学校.{0,6}保险|校方.{0,6}保险|看病保险/
  ),
  policy(
    'rent',
    '核对租房风险及所在地政策',
    rent,
    (x) => !(x.numeric || incidentalHousing.test(x.lower)) || /押金|看房|被骗|房东|骗局/.test(x.lower)
  ),
  policy(
    'rent-follow',
    '沿用租房话题切换所在地',
    /^(那)?(悉尼|墨尔本|维州|新州|布里斯班)(的)?呢?$/,
    (x) => x.ctx.last === 'rent'
  ),
  policy(
    'agent',
    '核对教育代理资质与收费',
    /中介|校代|教育代理|服务费|diy|代理.{0,8}授权|核实.{0,5}顾问|免费申请/
  ),
  policy('grant', '奖助与学费减免须另核资格', scholarship),
  policy('visa', '查阅一般学生签证流程', /签证|学签|下签|递签|存款证明|担保金|资金证明|subclass500/),
  policy('offer', '区分录取通知与入学确认', /offer|coe|留位费|有条件录取|无条件录取|录取通知|录取信/),
  policy(
    'path',
    '区分本科直入与衔接路径',
    /高考|本科直入|高中.*(?:学士|大学|出国|途径)|预科.{0,6}(区别|比较)|专升硕|专科生|专科申请|国际大一/
  ),
  policy(
    'materials',
    '核对申请材料与证明',
    material,
    (x) =>
      !x.active ||
      /公证|翻译件/.test(x.lower) ||
      (!x.flags.askFee && !x.flags.askEnglish && !x.flags.askEntry)
  ),
  policy(
    'timeline',
    '按照申请时间倒排',
    /时间线|倒排|什么时候准备|来得及|提前.{0,6}(?:启动|申请)|入学.{0,6}倒排/,
    (x) => !x.profileMatch
  ),
  policy(
    'research',
    '研究方向、课题与导师',
    /研究计划|套磁|研究型.{0,8}(?:导师|授课型|区别)|博士申请|申请博士|读博|phd|hdr|研究型/,
    (x) => !namedDirectory(x) && !x.f.ids.length,
    /签|工时|保险/
  ),
  policy(
    'support',
    '学习与职业支持渠道',
    /职业规划|求职|就业|找工作|实习|学校支持|跟不上|学业压力|听不懂课|学习辅导/,
    (x) => !namedDirectory(x)
  ),
  policy(
    'cities',
    '按相同住宿及通勤口径比较',
    /城市|哪个便宜|消费水平|墨尔本.{0,4}悉尼|悉尼.{0,4}墨尔本|布里斯班.{0,6}悉尼|生活成本对比/,
    (x) => !x.f.locations.length && !x.cricos.length && !x.subject?.key?.startsWith('0401'),
    /转账|租房|学费|押金/
  ),
  policy(
    'english',
    '区分英语总分、单项与豁免',
    /雅思|语言成绩|英语要求|英语|托福|pte|ielts|小分|听说读写|语言要求/,
    generalEnglish,
    /英语专业|读英语|学英语|英语教学|英语课程|英语培训|英语语言|语言班/
  ),
  policy(
    'grades',
    '核对成绩的原始计分口径',
    /均分|双非|绩点|挂科|gpa|换算|折算|七分制|加权平均|wam|百分制/,
    (x) => topicQuery(x) && !x.flags.askMoney,
    /转it|选校|签证|人民币/
  ),
  policy(
    'choose',
    '按专业与背景初筛学校',
    /排名|榜单|有哪些好大学|大学推荐|qs前|澳洲g8|八大有哪些|八大具体|大学怎么挑|报哪所大学|学校怎么挑|学校排名/
  ),
  policy(
    'start',
    '从学历、专业和申请步骤开始',
    /申请难|留学难|去澳洲读研|去澳洲留学|想留学|澳洲留学申请条件|入学门槛|读硕士|录取要求|去澳洲上大学|出国念书.*着手|留澳读书.*起点|留学流程|申请流程/,
    (x) => notProgram(x) && !x.subject && !x.numeric,
    /费用|多少|钱|预算|签证|成绩|雅思|英语|学费|生活费|一年|怎么办理/
  ),
  policy(
    'path-general',
    '查询通用升学路径',
    /读本科|高中|申请本科|澳洲本科|预科|大学直入|大一文凭/,
    (x) =>
      !x.f.locations.length &&
      !x.all &&
      !x.region &&
      (!x.subject || x.subject.key === '120101' || x.subject.key.startsWith('*foundation'))
  ),
  rule(
    4,
    'catalog.prices',
    '限定在可比的精研费用样本内',
    'prices',
    /便宜的学校|预算有限|性价比|学费低|学费最|学费对比|便宜的大学|便宜的项目|便宜的专业|学费便宜/,
    (x) => topicQuery(x) && !x.f.ids.length && !x.numeric
  ),
  rule(
    5,
    'budget.amounts',
    '识别金额及周期，按已填写项目计算',
    'budget',
    [],
    (x) => x.numeric && !x.cricos.length
  ),
  rule(
    5,
    'budget.intent',
    '先确认币种、期限及未填写的费用',
    'budget',
    budget,
    (x) => !x.active && !(x.profileMatch && x.flags.askFee && !economic(x))
  ),
  rule(6, 'directory.registry', '匹配官方注册记录并区分招生要求', 'directory', [], (x) => x.active),
  rule(
    7,
    'catalog.follow',
    '延续已选项目或补问目标专业',
    'catalog',
    [],
    (x) => x.f.explicit || (x.f.ids.length && focusInquiry(x))
  ),
  rule(
    7,
    'catalog.shortlist',
    '按方向给出可核实的精研样本',
    'catalog',
    [],
    (x) =>
      x.f.track &&
      /硕士|申研|申请|想读|想学|推荐|转码|怎么选|选校|转it|能去|跨申|跨专业|转专业/.test(x.lower)
  ),
  rule(
    7,
    'guide.choose-general',
    '先明确学校和专业筛选条件',
    'guide:choose',
    /八大|八校|选校|排名|哪些学校|院校库|跨专业|想转|转码|跨申|转it|怎么选学校/
  ),
  rule(7, 'catalog.clarify', '需先确认学校及项目', 'catalog', /学费|一年费用/),
  rule(7, 'guide.nearest', '检索相似问法并检查最低匹配度', 'nearest'),
]
export const ruleTable = [...earlyRules, ...rules]
export function choose(table, x) {
  return table.find(
    (r) =>
      (!r.patterns.length || r.patterns.some((p) => p.test(x.compact))) &&
      !r.excludes.some((p) => p.test(x.compact)) &&
      r.when(x)
  )
}

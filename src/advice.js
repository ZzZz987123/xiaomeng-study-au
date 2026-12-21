import {courses,course,school,output,title,unique} from './knowledge.js'
import {num} from './budget.js'

// Contextual additions are anchored to the same sources as the question.
export function tailor(a,id,q,f){
  const first=(text,key)=>{a.details.unshift(text);a.refs=unique([...a.refs,key])}
  if(id==='rent'){
    if(/悉尼|新州|新南威尔士|nsw/i.test(q)||f.ids.some(s=>['us','ns'].includes(s))){
      first('悉尼所在的新州，普通住宅租约的押金上限为 4 周租金，预付租金最多 2 周。先确认租约类型，不要套到其他州。','nsw')
    }else if(/墨尔本|维州|维多利亚州|vic/i.test(q)||f.ids.some(s=>['moh','mel'].includes(s))){
      first('维州普通租赁可查 RTBA 押金托管和回执。学生住宿请先核实合同类型。','vic')
    }
    if(/多少钱|费用|价格|贵|租金|多少|预算/.test(q)){
      a.lead='租金要先分清整套、单间与是否包水电。离线资料无法报出当前空房价格。'
      first('用周租 400 澳元举例，租 52 周是 20,800 澳元，月均约 1,733.33 澳元。用实际报价替换，别简单乘 4。','budget')
    }
  }
  if(id==='grant'){
    if(f.ids.includes('ns'))first('UNSW 的 International Student Award 页面列明 2026、2027 入学及 20% 学费支持，同时设有适用国籍、课程和申请条件。需先核对资格名单，不能假设自己适用。','nsAward')
    else if(!f.ids.length||f.ids.includes('uq'))first('例如 UQ International Excellence Scholarship 对 2027 年符合条件的全日制国际生自动评估。获奖者每学期学费减免 25%，仍需满足录取条件、竞争性成绩及叠加限制。','uqAward')
  }
  if(id==='money'){
    if(/布里斯班|昆大|昆士兰/.test(q)||f.ids.includes('uq'))first('昆大估算布里斯班校外或学生住宿的学生每月约 1,326～3,739 澳元，已含房租等常见开支。不能再叠加同一笔房租。','uqLife')
    if(/墨尔本|蒙纳士|莫纳什/.test(q)||f.ids.includes('moh'))first('蒙纳士 MUARC 住宿资料给出的合租例子从每周约 275 澳元起，地点和合同影响很大。仅作量级参考，请查所选校区的当天房源。','melLife')
    if(/悉尼/.test(q))first('悉尼大学建议结合住宿类型、地段与离校距离核算。先确定校区，再从相同租期的三个有效房源取中间价，另计交通和账单。','sydLife')
    const budget=q.normalize('NFKC').match(/(\d+(?:\.\d+)?)\s*万(?!澳|刀|美元)/)
    if(budget){
      const limit=Number(budget[1])*10000
      if(!/人民币|rmb|cny/i.test(q))a.lead='先确认你说的 '+budget[1]+' 万是人民币还是澳元，是否包括学费。下面只按人民币演算。'
      const sample=f.chosen[0]||course('moh')
      first('举例，按假设汇率 1 澳元兑 4.70 元人民币，'+num(limit)+' 元人民币约合 '+num(limit/4.7)+' 澳元。'+title(sample)+' 2027 年参考学费为 '+num(sample.fee)+' 澳元，'+(limit/4.7>sample.fee?'扣除学费余约 '+num(limit/4.7-sample.fee)+' 澳元，还要承担住宿、保险与生活费。':'仅学费一项已达到或超过这笔预算。')+'汇率非实时，换用实际值再判断。',sample.refs.find(k=>k.includes('Fee')||k.includes('Page'))||sample.id)
    }
  }
  if(id==='materials'&&f.ids.includes('mel')&&f.track==='计算机')first('墨大信息技术 200 学分路径的材料清单提到编程课的详细大纲。写清学过的内容和考核，不能只交课程名称。','melApply')
  if(id==='path'&&/专升硕|专科|大专/.test(q)){
    a.title='专科学历需要单独评估'
    a.lead='不能只按“专科”两个字判断能否申硕。现有项目列出的常见学士路径，不自动覆盖专科学历。'
    a.details=['准备学历证书、修读年限、成绩单、工作经历和目标课程，询问学校是否认定等效学历，或是否有认可的衔接课程。','如有本科衔接或学分减免方案，书面核对剩余学分、升读条件、总时间和总成本。']
    a.refs=['path','credit','apply'];a.action='handoff'
  }
  return a
}
export function prices(f){
  const list=courses.filter(c=>!f.track||c.track===f.track).sort((a,b)=>a.fee-b.fee)
  const cheapest=list.slice(0,3)
  return {...output('按国际生年度参考学费初筛','在已收录的'+(f.track||'硕士')+'项目中，按 2027 年首年或标准年度费用列出较低的三项。这里只比较学费，未考虑奖学金。',
  [...cheapest.map(c=>title(c)+' · '+c.duration+' · '+num(c.fee)+' 澳元'), '学制、授课负荷和城市房租会改变全程支出。选课前先查入学资格，再看总成本。'],
  cheapest.flatMap(c=>c.refs.filter(k=>!k.endsWith('EN'))),'compare',cheapest.map(c=>school(c.school).name+c.title+'硕士 '+c.code+' 申请条件')),exampleIds:cheapest.map(c=>c.id)}
}
export function knownRequest(q,f,ctx){
  if(/^(?:请问|小梦)?(?:你好呀?|您好|嗨|在吗|哈[喽啰罗]|hello|hi|你是谁|你能做什么|你能做些什么|你有什么功能|小梦|早上好|晚上好|在不在)(小梦)?$/.test(q))return 'greeting'
  if(/^(?:好的|太好了|多谢|谢谢|谢谢你|感谢|再见|拜拜)(小梦|啦|你|呀)?$/.test(q))return 'thanks'
  if(/申请难|留学难|去澳洲读研|去澳洲留学|想留学|澳洲留学申请条件|入学门槛|读硕士|录取要求|去澳洲上大学/.test(q)&&!f.ids.length&&!f.track&&!/费用|多少|钱|预算|签证|成绩|雅思|英语|学费|生活费|一年|怎么办理/.test(q))return 'start'
  if(/跨专业|想转|转码|跨申|转it/.test(q)&&!f.track&&!f.ids.length)return 'choose'
  if(/半工半读|打工|兼职/.test(q))return 'work'
  if(/语言班|语言衔接|配语言|英语不够|雅思不够|后补雅思|后补语言|没考雅思|没有雅思|雅思没出/.test(q))return 'languagePath'
  if(/抵学分|转学分|学分转|课程减免|学分减免|学分豁免|转学校|想转学|课程豁免|免修/.test(q))return 'credit'
  if(/职业规划|求职|就业|找工作|实习|学校支持|跟不上|学业压力|听不懂课/.test(q))return 'support'
  if(/研究型|读博|博士|套磁|phd|研究计划/.test(q)&&!/签|工作|工时|保险/.test(q))return 'research'
  if(/城市|哪个便宜|消费水平|墨尔本.{0,4}悉尼|悉尼.{0,4}墨尔本/.test(q)&&!f.ids.length&&!/转账|租房|学费|押金/.test(q))return 'cities'
  if(!f.ids.length&&/雅思|语言|英语|托福|pte/.test(q)&&!/学签|签证|材料|英语专业/.test(q))return 'english'
  if(!f.ids.length&&/均分|双非|绩点|挂科|gpa/.test(q)&&!/转it|选校|签证/.test(q))return 'grades'
  if(!f.ids.length&&/便宜的学校|预算有限|性价比|学费低|学费最|学费对比|便宜的大学|便宜的项目|便宜的专业|学费便宜/.test(q))return 'prices'
  if(ctx.last==='rent'&&/^(那)?(悉尼|墨尔本|维州|新州|布里斯班)(的)?呢?$/.test(q))return 'rent'
}

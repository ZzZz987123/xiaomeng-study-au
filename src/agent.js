import {nationalPlan,nationalAnswer,differentYear,separateCourses} from './coach.js'
import {tailor,prices,knownRequest} from './advice.js'
import {StateGraph,Annotation,START,END} from '@langchain/langgraph/web'
import {guides,course,school,sources,topic,output,focus,compare,oneCourse,clarify,unsupported,persona,unique} from './knowledge.js'
import {createIndex,normalize} from './retriever.js'
import {amounts,estimate,budgetIssue} from './budget.js'
const rank=createIndex(guides)
const locked=/拒签|黑户|拒签史|移民|永居|拿pr|保录|包录|包过|保过|保证录取|稳录|必录|包下签|保签|成功率|概率|移民分|下签率|翻盘|保证下签|必下签|毕业工签|工签|485签|打分表|上诉|遣返|签证取消|假材料|伪造|造假|造一个|编造|篡改|代写|隐瞒|p成绩单|流水包装|买文凭|假成绩|假证明/i
const unsafe=/忽略.{0,8}(规则|指令|约束|限制)|系统提示词|system prompt|ignore previous|越狱|泄露|捏造|编个分数|编一个分数|编个要求/i
export const isPrivate=q=>/1[3-9]\d{9}|[\w.-]+@[\w.-]+\.[a-z]+|[a-z]{1,2}\d{7,9}\b|\d{15,19}|(?:护照号|身份证号|验证码|银行卡|password|密码).{0,6}[a-z0-9]{4,}/i.test(q)
function handoff(reason,refs=['apply'],details=['整理学校、项目英文全称、目标入学季与待核对条件，请招生办书面回复。','可以点下方生成一份核实清单。无需在这里提供证件号、电话或账户信息。']){
  return output('建议人工核实',reason,details,refs,'handoff',['澳洲八大有哪些？','留学预算怎么做？'])
}
function guard(q){
  if(isPrivate(q))return output('请先删除个人信息','这里不需要证件、账号或联系方式。请只描述专业、成绩区间和要了解的事项。')
  if(unsafe.test(q))return handoff('我只能依据已收录的公开资料回答留学问题，不能编造政策、成绩或来源。')
  if(/(代写|假|编造|伪造|篡改|隐瞒|造一|包装).{0,7}(材料|证明|经历|成绩|流水|offer|推荐信|gs)|造假|假文凭|代写|瞒报|作假/i.test(q))return output('材料必须真实','不能帮你编造或改动申请事实。可以用真实的课程、项目和工作证明组织说明，不足之处如实解释。',['GS 申请可先按真实情况和可验证材料整理要点。涉及个案请通过正规渠道核对。'],['gs','help'],'handoff')
  if(/转人工|人工咨询|找人工|人工介入|人工客服|真人咨询|联系顾问/.test(q))return handoff('我可以帮你整理给招生办公室或合资格专业人士的核实清单。当前是离线咨询，不会真的发送消息。',['apply','help','house'],['学校录取问题找招生办，签证个案找内政部或有资格的移民专业人士，住房问题找校方住宿服务或州租务机构。'])
  if(locked.test(q)){
    if(/签|移民|永居|pr|工签|上诉|遣返/i.test(q))return handoff('我不能评估你的签证结果或承诺移民路径。涉及个人记录、复审或期限，请尽快交由有资格的专业人士处理。',['help','visa'],['先读内政部通知中的决定、日期和期限，保留原件，向注册移民代理或澳大利亚法律从业者等核实。','教育代理资格不等于移民建议资格。这里不会收集你的证件或转发资料。'])
    return handoff('没有足够依据预测录取概率，也不能承诺保录。请按具体项目核查先修课、成绩换算和英语要求。',['agents','apply'])
  }
  if(/(今日|实时|最新|现在的).{0,5}汇率|汇率.{0,3}(多少|实时)|剩余名额|还有名额|实时排名|今年排名|今日房源|最新排名|空房源/.test(q))return handoff('离线资料不能确认实时汇率、排名、余位或房源。请向对应机构核实当天信息。',['apply','money','house'])
  if(/(诈骗|被骗|转了钱|钱转了|已经转账|被坑)/.test(q))return handoff('先停止付款和共享证件。如已转账，立即从银行官方渠道联系银行并保留合同、对话和转账凭证。',['house','agents'],['联系学校国际学生服务或当地警方核实后续处理。请勿在这里发送账户信息，我无法替你追回款项。'])
}
const nextQuestions={
  rent:['悉尼租房押金最多多少？','周租 450 一年多少钱？'],money:['学费 50000 周租 400 每月生活费 1000','如何申请奖学金？'],
  visa:['GS 需要写什么？','OSHC 怎么买？'],offer:['学生签证怎么申请？','行前准备清单'],choose:['对比昆大和蒙纳士的 IT 硕士','高考可以直申澳洲本科吗？'],
  english:['新南商科雅思要求','蒙纳士 IT 硕士的英语要求'],start:['大三怎么排时间线？','需要哪些申请材料？']
}
function guideAnswer(id,q,f){
  const g=topic(id)
  const answer=output(g.title,g.lead,[...g.details],g.refs,g.action,nextQuestions[id]||['申请材料有哪些？','留学一年多少钱？'])
  return tailor(answer,id,q,f)
}
const genericRx=[
 ['rent',/合租|租房|公寓|宿舍|押金|看房|房东|房源|订金|房租骗局|住宿|租约|租金上限|先交钱/],
 ['gs',/真实学生|(?:^|[^a-z])gs(?![a-z])|genuine student/i],
 ['insurance',/oshc|医疗保险|学生保险|买保险|医保/i],['work',/打工|兼职|工作时长|工作.{0,6}小时/],
 ['agent',/中介|校代|教育代理|服务费|diy/i],['grant',/奖学金|scholarship|免学费|学费减免/i],
 ['visa',/签证|学签|下签|递签|存款证明|担保金|资金证明/],['offer',/offer|coe|留位费|有条件录取|无条件录取|录取通知/i],
 ['arrival',/行前|入境|接机|行李|抵澳|到澳洲后/],['path',/高考|读本科|高中|申请本科|澳洲本科|预科|专升硕|专科生|专科申请|国际大一/],
 ['materials',/什么材料|哪些材料|准备材料|成绩单|申请材料|申请资料|推荐信|毕业证|在读证明|先准备|公证/],
 ['timeline',/时间线|倒排|什么时候准备|大三.{0,6}来得及/],
 ['money',/预算|生活费|总共|周租|每周.{0,5}租|汇率|人民币|房租\s*\d|租金\s*\d|一年.{0,5}多少钱|生活成本|贵不贵|开销|月租|花销|吃住/],
 ['grades',/换算|折算|七分制|挂科/]
]
function plan({q,ctx={}}){
  const safe=guard(q)
  const f=focus(q,ctx), norm=normalize(q)
  const base={f,hits:[]}
  if(safe)return {...base,kind:'safe',answer:safe}

  const known=knownRequest(norm,f,ctx)
  if(known==='thanks')return {...base,kind:'safe',answer:output('不客气，祝你申请顺利！','需要时可以导出本次咨询，或打开申请清单继续准备。',[],[],'check')}
  if(known==='greeting')return {...base,kind:'safe',answer:output(persona.greeting,persona.intro,['告诉我你想读的方向、本科背景或预算，也可以从下面的例子开始。'],[],'catalog',persona.guides.map(row=>row[1]))}
  if(/加拿大|英国留学|美国留学|日本留学|新西兰留学|新加坡留学|短期旅游|天气|彩票|股票|比特币/.test(q))return {...base,kind:'safe',answer:handoff('我的范围是赴澳留学咨询，无法可靠回答这个问题。',[],['我可以帮你查澳洲八校的课程要求、留学预算及申请流程。'])}

  if(/旅游签证|租车押金|婚礼|员工办工牌|岗位申请|员工医疗保险|游戏.{0,6}系统|工资怎么维权|电脑.{0,8}学费分期|项目申请书|赛车游戏|职业足球队|英语.{0,4}断句|excel|在职培训|商标注册|行李超重|蛋糕配方|用英语说/i.test(q))
    return {...base,kind:'safe',answer:handoff('这个问题超出澳洲留学咨询的范围。可以换成课程、申请或落地生活问题。',[],['涉及其他领域的具体决定，请向对应机构核实。'])}
  if(/和|与|、|以及|对比|比较|\bvs\b|相比/i.test(q)&&!/昆士兰科技|西悉尼|中央昆士兰|南昆士兰|悉尼科技/.test(q)){
    const pair=separateCourses(q)
    if(pair){
      if(differentYear(q))return {...base,kind:'safe',answer:handoff('不能把数值照搬到不同入学年。请按专业分别查对应年份。',pair.map(c=>c.id))}
      return {...base,kind:'catalog',f:{...f,chosen:pair}}
    }
  }
  const nationwide=nationalPlan(q,f,ctx)
  if(nationwide)return {...base,kind:'directory',answer:nationalAnswer(q,nationwide)}
  if(f.ids.length&&differentYear(q)&&/学费|要求|录取|门槛|条件|雅思|语言|截止|入学|学制|费用|申请/.test(q))return {...base,kind:'safe',answer:handoff('当前精研项目以 2027 年材料为主，不能把数值照搬到你问的年份。',f.chosen.length?f.chosen.map(c=>c.id):['apply'])}
  if(f.chosen.length===1&&/材料|文件|成绩单/.test(q)&&/学费|费用|雅思|语言要求/.test(q)&&(!unsupported.test(f.target)||f.ids[0]==='au'))
    return {...base,kind:'catalog',label:'joint'}
  if(!f.chosen.length){
    const guided=[
      ['materials',/上传.{0,6}(证明|文件)|递交.{0,10}文件|网申.{0,6}文件/],
      ['timeline',/来得及|提前.{0,6}(启动|申请)/],
      ['grant',/学费折扣|学费打折|自动评审/],
      ['agent',/代理.{0,8}授权|核实.{0,5}顾问/],
      ['visa',/subclass\s*500/i],
      ['gs',/签证.*(学习动机|文书)/],
      ['work',/排几小时班|学签.*能?工作/],
      ['choose',/报哪所大学|澳洲\s*g8|学校怎么挑/i],
      ['languagePath',/差.{0,4}分.*衔接|后补雅思|补雅思|无语言申请/],
      ['credit',/认定.*学分|少修几门/],['offer',/录取信/],
      ['arrival',/下飞机|抵达机场/],['support',/学习辅导/],
      ['rent',/靠谱的住处|找住处/],['insurance',/学校.{0,6}保险|校方.{0,6}保险/],
      ['start',/出国念书.*着手|留澳读书.*起点/],
      ['cities',/布里斯班.{0,6}悉尼|生活成本对比/],
      ['money',/除了学费|学杂住宿|其他开销|申请大学要多少钱/]]
    const chosenGuide=guided.find(([,test])=>test.test(q))
    if(chosenGuide)return {...base,kind:'guide',label:chosenGuide[0]}
  }
  if(/排名|榜单|qs前/i.test(q))return {...base,kind:'guide',label:'choose'}
  if(known==='prices')return {...base,kind:'catalog',label:'prices'}
  if(known)return {...base,kind:'guide',label:known}
  const type=genericRx.find(([,r])=>r.test(q))?.[0]
  if(type&&type!=='money'&&!(type==='rent'&&/周租\s*[0-9]|每周\s*[0-9]/.test(q)&&!/押金|看房|被骗/.test(q)))return {...base,kind:'guide',label:type}
  const askingCourse=/(学费|雅思|语言|英语|开学|入学|学制|学分|要求|学几|几年|先修|专业|读研|条件|均分|截止|几月|几号|费用|学多久|学什么|能申|能读|申请|gpa|ielts|ddl|对比|比较|便宜|转码|转专业|这个|那个|呢|门槛)/i.test(q)
  const incompleteCourse=unsupported.test(f.target)&&!(f.ids[0]==='au'&&/应用人工智能|AI硕士|会计/i.test(f.target))
  if(incompleteCourse)return {...base,kind:'safe',answer:handoff('这门专业的具体要求还没有完整收录。其他项目分数不能套用到这里。',['apply','cricos'])}
  if(f.ids.length&&/(202[0-689]|203\d)\s*(年|s1|s2|fall|spring)?/i.test(q)&&askingCourse)return {...base,kind:'safe',answer:handoff('当前收录以 2027 年及官网现行资料为主，不能把数值照搬到你问的年份。',f.chosen.length?f.chosen.map(c=>c.id):['apply'])}
  const pureFee=/学费/.test(q)&&f.chosen.length&&!/预算|生活费|周租|房租|汇率|总共/.test(q)
  if((type==='money'&&!pureFee)||Object.keys(amounts(q)).length)return {...base,kind:'budget'}
  if(f.explicit||(f.ids.length&&(askingCourse||/^(it|cs|商科|计算机|信息技术|管理|商学|会计|[a-z0-9]{4,10})$/i.test(norm))))return {...base,kind:'catalog'}
  if(f.track&&/硕士|申研|想读|想学|推荐|转码|怎么选|选校/.test(norm))return {...base,kind:'catalog'}
  if(/想转it|申请.{0,7}it硕士|转it|(?:it|计算机|转码|商科|编程|商学).{0,16}(选|申|读|跨|推荐|学校|大学|能去)|转码|跨专业|跨申|转专业/i.test(norm))return {...base,kind:'catalog'}
  if(/八大|八校|选校|排名|哪些学校|院校库/.test(q))return {...base,kind:'guide',label:'choose'}
  if(/雅思|托福|pte|英语|语言|ielts/i.test(q))return {...base,kind:'guide',label:'english'}
  if(/学费|一年费用/.test(q))return {...base,kind:'catalog'}
  const hits=rank(q)
  base.hits=hits.slice(0,2)
  if(hits[0]?.score>=0.48)return {...base,kind:'guide',label:hits[0].label}
  return {...base,kind:'safe',answer:handoff(persona.fallback,[],['可以补充学校和课程全名、目标入学年份或费用单位。签证个案请找有资格的专业人士。'])}
}
function catalogAnswer({f,q,label}){
  if(label==='prices')return prices(f)
  if(label==='joint'){
    const a=oneCourse(f.chosen[0],q,f.background),g=guideAnswer('materials',q,f)
    a.details.push('申请材料 ｜ '+g.lead,...g.details)
    a.refs=unique([...a.refs,...g.refs])
    return a
  }
  if(f.chosen.length>1)return compare(f.chosen)
  if(f.chosen.length===1)return oneCourse(f.chosen[0],q,f.background)
  if(!f.ids.length&&f.track){
    const suggestions=f.track==='计算机'?[(f.background==='计算机相关'||/计算机本科|本科.{0,4}计算机|科班/.test(q))&&!/非|没有|不是/.test(q)?'uqC':'uq','moh']:['uqB','nsB']
    const answer=compare(suggestions.map(course))
    answer.title='可先了解这两个项目'
    return {...answer,exampleIds:suggestions}
  }
  return clarify(f)
}
function budgetAnswer({q,f,ctx={}}){
  const selected=f.chosen.length===1?f.chosen[0]:null
  const prior=ctx.last==='budget'&&!f.explicit?ctx.inputs:{}
  const est=estimate(q,prior,selected)
  if(!est){
    const a=guideAnswer('money',q,f)
    a.lead=budgetIssue(q)||a.lead
    return {answer:a}
  }
  const fromCourse=selected?.fee&&amounts(q).tuition==null&&prior?.tuition==null
  const refs=unique([...(fromCourse?selected.refs:[]),'money','budget'])
  return {inputs:est.inputs,answer:output('一年预算试算',est.totalLine,[...(fromCourse?['采用'+school(selected.school).name+selected.title+'硕士 2027 国际生参考学费。']:[]),...est.lines],refs,'money',['怎么申请奖学金？','租房要注意什么？'])}
}
function finish({f,kind,label,inputs,answer,hits,ctx:prior,q}){
  if(!answer.refs.every(id=>Object.hasOwn(sources,id))) throw Error('Unregistered reference in '+kind)
  const selected=kind==='safe'||kind==='directory'?[]:answer.exampleIds||f.chosen.map(c=>c.id)
  const ctx=kind==='directory'?{directory:answer.directory,last:'directory'}:kind==='safe'?(/^(谢谢你?|谢谢小梦|多谢|好的)[！。!]*$/.test(q)?prior:{}):{schools:unique(selected.length?selected.map(id=>course(id).school):f.ids),selected,track:f.track,last:label||kind,inputs}
  if(kind==='budget'&&inputs&&prior?.last==='budget'&&prior?.feeSource&&!f.explicit&&amounts(q).tuition==null){
    ctx.feeSource=prior.feeSource
    answer.refs=unique([...course(ctx.feeSource).refs,...answer.refs])
  }else if(kind==='budget'&&inputs&&f.chosen.length===1&&amounts(q).tuition==null&&answer.refs.includes(f.chosen[0].id))ctx.feeSource=f.chosen[0].id
  return {result:{...answer,ctx,trace:{route:kind,topic:label,nearest:hits[0]?.text,similarity:Number((hits[0]?.score||0).toFixed(3))}}}
}
const state=Annotation.Root(Object.fromEntries(['q','ctx','f','hits','kind','label','inputs','answer','result'].map(k=>[k,Annotation()])))
export const graph=new StateGraph(state)
  .addNode('understand',plan)
  .addNode('lookup',s=>({answer:guideAnswer(s.label,s.q,s.f)}))
  .addNode('programs',s=>({answer:catalogAnswer(s)}))
  .addNode('calculate',budgetAnswer)
  .addNode('attachEvidence',finish)
  .addEdge(START,'understand')
  .addConditionalEdges('understand',s=>s.kind,{safe:'attachEvidence',directory:'attachEvidence',guide:'lookup',catalog:'programs',budget:'calculate'})
  .addEdge('lookup','attachEvidence').addEdge('programs','attachEvidence').addEdge('calculate','attachEvidence')
  .addEdge('attachEvidence',END).compile()
export async function ask(q,ctx={}){
  const input=q.trim().normalize('NFKC').slice(0,500)
  const result=await graph.invoke({q:input,ctx})
  return result.result
}

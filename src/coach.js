import {coreIds,providers,allRows,row,findRows,samples,detectSubject,detectLevel,detectRegion,nameFor,nameOf,fmt,matchPlace,meta,fields,levelNames} from './registry.js'
import {output,unique,courses,compare,school,oneCourse,focus,unsupported,topic} from './knowledge.js'
const tips={
 '01':'区分授课、实验与研究路径。列出数学、化学、生物或实验训练的课程大纲，研究方向再核对课题组与导师。',
 '02':'把入门转专业和进阶方向分开。核对编程、算法、数学先修及本科专业限制，比较时先看必修课和实习安排。',
 '03':'先确定工程分支和本科先修课。想走职业认证路径时，按课程、校区和入学年查 Engineers Australia，不能只看学校名称。',
 '04':'区分建筑设计、城市规划、建造管理和建筑师路径。逐校核对作品集规格、设计工作室先修及职业认证。',
 '05':'区分实验室、农场实践与环境管理。核对科学背景、实地教学地点、交通和野外实践开支。',
 '06':'先明确是否已有执业资格。区分初始资格课程和在职进修，逐项核对先修、英语单项、临床实习和专业注册要求。',
 '07':'教育研究与初始教师培养用途不同。先定任教学段和学科，再让学院核对本科修课、实践安排及对应认证。',
 '08':'比较普通入门、相关背景进阶及职业转换路径。按本科先修、学制、实习及职业认证要求筛选，别只比较一年学费。',
 '09':'同一领域可能有专业执业与学术研究两条路。确认学位用途、前置学分、实习与认可机构，尤其留意课程所在州。',
 '10':'先核对作品集、试演或写作样本的格式、件数、截止日期和版权要求，再看工作室资源与器材成本。',
 '11':'区分职业实操与管理课程。核对证书层级、实训地点、设备和材料费用、实践安排及升读协议。',
 '12':'明确是中小学、衔接还是技能课程。核对年龄、英语、监护与升读条件。衔接课程不自动保证进入目标学位。'}
const specialties=[
 ['0603','护理请先说明你是首次学习护理，还是已持护士资格想进修。先核对是否面向初学者，再查 Ahpra 的认可课程、英语注册条件和临床实习要求。',['ahpra']],
 ['060','医学健康类先核对前置学科、入学考试或面试要求。若目标职业受监管，请逐项查询认可课程和注册条件。',['ahpra']],
 ['0617','康复治疗方向要核对解剖学、生理学等先修与实习要求。按具体职业核实注册机构，不能用相邻职业的条件替代。',[]],
 ['090701','区分普通心理学学习与执业路径。带上已有心理学学分和研究训练，分别核对 APAC 认证阶段及 Ahpra 注册要求。',['apac','ahpra']],
 ['090501','首次取得社工资格和已有资格后进修是两条路线。重点核对 Qualifying 标识、社会科学学分、实习安排和 AASW 认证。',['aasw']],
 ['0909','先确认目标是法律研究还是在当地执业。JD、LLB 与 LLM 作用不同，应向目标州的法律准入机构核实课程与实践要求。',[]],
 ['0701','先确定幼儿、小学或中学学段。中学方向请准备本科课程大纲并核对任教学科；幼教另向 ACECQA 核查认可范围。',['aitsl']],
 ['0401','建筑学与规划专业不可互换。若目标是建筑师方向，按 AACA 清单复核具体学位，另查作品集、工作室学分及后续注册要求。',['aaca']],
 ['0315','航空工程、飞行训练和无人机操作不是同一路径。确认培养目标、设备实训和另需取得的操作资质。',['ea']],
 ['0801','会计转专业先看课程是否对已有会计背景设限。职业认可需要按具体课程与修课组合核对。',[]],
 ['*data','数据方向先看统计、线性代数和编程要求，再比较项目偏数据建模、系统实现还是商业决策。',[]],
 ['*drone','无人机方向可分别查飞行操作、航空工程和遥感测绘。学位、设备实训与飞行许可需要分开确认。',[]]]
export function guidance(key=''){
 const spec=specialties.find(([prefix])=>key.startsWith(prefix))
 return spec?[spec[1],spec[2]]:[tips[key.slice(0,2)]||'先核对课程大纲、先修课和学习层级。同名方向可能分属不同学院，入学条件请按项目逐项确认。',key.startsWith('03')?['ea']:key==='07'?['aitsl']:[]]
}
const idSetting=new Set(Object.values(coreIds))
const specialFAQ=/奖学金|押金|租房|签证|医保|兼职|每周工作|面试造假|留学中介|高考直申|工作时长|留位费|有条件录取|offer|co[eE]|GS怎么写|OSHC|生活费|周租|预算计算/i
const yearPattern=/(?:^|[^\d])(?:20)?(2[0-689]|3\d)\s*(?:年(?:入学)?|[st][123]|fall|spring)/i
export function differentYear(q){return yearPattern.test(q)||/(?:^|[^\d])20(?:2[0-689]|3\d)(?!\d|\s*(?:澳元|刀|澳币))/.test(q)||/二[零〇]二[六八九]年/.test(q)}
export function separateCourses(q){
 const parts=q.replace(/^(?:请|帮我|可以|能否|麻烦|想)?(?:比较|对比|看看)/,'').split(/和|与|、|以及|对比|比较|\bvs\.?\b|相比/gi).map(s=>s.trim()).filter(Boolean)
 if(parts.length<2||parts.length>3)return
 const picked=[]
 for(const part of parts){
  const f=focus(part,{schools:picked.length?[picked.at(-1).school]:[]})
  if(f.chosen.length!==1||(!f.matched&&unsupported.test(part)&&!(/会计|应用人工智能/.test(part)&&f.ids[0]==='au')))return
  const c=f.chosen[0]
  if(/金融|工程管理|商业分析|数据科学|护理|医学|教育|法学/.test(part))return
  if(!f.matched&&!part.includes(c.title)&&!(/计算机|信息技术|商科|\b(?:it|cs)\b/i.test(part)))return
  picked.push(c)
 }
 if(new Set(picked.map(c=>c.id)).size!==picked.length)return
 return picked
}
const profileIds=ctx=>(ctx.schools||[]).map(id=>providers.findIndex(t=>t[0]===coreIds[id])).filter(x=>x>=0)
const fieldPlan=/专业|学校|院校|课程|申|读|学科|大学|院系|择校|入学|学制|选校|本科|硕士|博士|查|代码|费用|学费|语言|雅思|条件|要求|背景|比较|对比|有哪|推荐|资格|认证|能去|分数|途径|怎么|哪些|什么|项目|几周|多久|多少钱|换成|改成|转专业|方向|college|university|master|bachelor|diploma/i
export function nationalPlan(q,f,ctx={}){
 const prev=ctx.directory
 if(/翻译公证|材料.*公证|本科直入|高中.*学士|雅思不够|英语不够|后补语言|学校的英语要求|英语要求是|语言班怎么配|语言班.*后补/.test(q))return
 if(specialFAQ.test(q)&&!/课程代码|cricos\s*\w{6}/i.test(q))return
 const identifiers=q.toUpperCase().match(/(?<![A-Z0-9])(?:\d{6}[A-Z0-9]|\d{5}[A-Z])(?![A-Z0-9])/g)||[]
 const codes=identifiers.filter(id=>row(id))
 const ids=matchPlace(q),isOther=ids.some(i=>!idSetting.has(providers[i][0]))
 const target=q.split(/想申请|打算申|想学|想读|申请(?=[^?？]*(?:硕士|学士|本科|博士))|转读|想转|跨申|改成|改为|换成|要读|读(?=.{1,9}(?:硕士|研究生))/).at(-1)||q
 const subject=detectSubject(target.replace(/(?:it|信息技术|计算机)\s*(?:硕士)?(?:对|要学|需要|学什么|要什么).*数学/i,"信息技术").replace(/非计算机本科|计算机本科(?!$)|本科专业为.{1,7}[，,]/g,''))
 const follow=!!prev&&/这个|那个|这几|第[一二三123]个|它|同校|学费|另一个|条件|雅思|英语|年限|多久|认证|要求|材料|学制|怎么样|换成|换到|有哪些|代码|课程|语言|截止|开学|呢|哪个|还有|分数|费用|一共|比较|第一项|校区|对比/.test(q)
 const ordinal=q.match(/第([一二三123])(?:项|个|所|门|条)/)
 if(!codes.length&&ordinal&&prev?.shown){
   const id=prev.shown['一二三123'.indexOf(ordinal[1])%3]
   if(id)codes.push(id)
 }
 const level=detectLevel(target.replace(/(?:我|我的)?本科.{0,14}?(?:想去|打算去|想要|想读|想申)/,' ')),region=detectRegion(q)
 const hot=/全部课程|全澳|全国院校|全国课程|注册课程|所有学校|所有专业|所有大学|全学科|有哪些专业|八大以外|除了八大|专业目录|CRICOS查询/i.test(q)
 const verified=f.matched||f.chosen.some(c=>q.includes(c.title.normalize('NFKC')+'硕士')||q.toLowerCase().includes(c.en.toLowerCase()))
 const narrow=subject&&!['02','0201','08'].includes(subject.key)
 const alt=!!subject&&(['0801','0701','070101','0909','0603','020119'].includes(subject.key)||subject.key.startsWith('*'))
 const wantsDetail=/(?:雅思|学费|多少钱|费用|门槛|语言|条件|录取|均分|学分|专业|时长|几年|要求|学制|校区|截止)/.test(q)
 const isTier=level&&level!=='硕士'&&level!=='授课型硕士'&&!/本科.{0,10}(?:申请|转|读研|能申|硕士)|(?:计算机|商科|非计算机)本科|高考|专科|专升硕|博士申请|申请博士|研究计划|套磁/.test(q)
 const mayAsk=subject&&(fieldPlan.test(q)||q.length<12||ids.length>0)
 const explicitNew=subject&&!verified&&mayAsk&&(narrow||alt||isTier)
 const onlySchool=ids.length&&(!f.track||isOther)&&!verified&&/有哪些|开设|有什么|学科|课程列表|介绍|查学校|学校信息|读本科/.test(q)
 if(!codes.length&&!isOther&&!explicitNew&&!hot&&!onlySchool&&!(isTier&&(ids.length||subject||region))&&!(prev&&(follow||level||region||ids.length)&&!verified)&&!(/^\d{5}[A-Za-z]$/.test(q)&&ids.length))return
 if(!codes.length&&!isOther&&!hot&&verified&&!isTier&&!prev)return
 if(!codes.length&&!isOther&&!hot&&!prev&&/高考|申请流程|录取通知|专业背景|大学申请文件|开学前安排|计算机本科能申|非计算机本科|本科是机械|转IT|如何去澳洲读硕士/i.test(q)&&!narrow)return
 const inherit=prev&&!/重新|换个方向|不考虑|全澳/.test(q)
 const indexes=ids.length?ids:(inherit?prev.ids:hot?[]:profileIds(ctx))
 const key=subject?.key||(inherit?prev.key:'')
 const filter={ids:indexes,key,level:level||(inherit?prev.level:''),region:region||(inherit?prev.region:''),label:subject?.label||(inherit?prev.label:''),codes:codes.length?codes:inherit&&!subject&&!level&&!ids.length&&!region?prev.codes||[]:[]}
 if(codes.length)Object.assign(filter,{ids:[],level:'',key:'',region:'',label:''})
 return {filter,wantsDetail}
}

export function nationalAnswer(q,{filter,wantsDetail}){
 const rows=findRows(filter)
 const picks=samples(rows,filter)
 const selectedIds=filter.ids.map(i=>providers[i][0])
 const noCourse=filter.ids.filter(i=>!rows.some(r=>r[1]===i))
 const selected=picks.map(r=>r[0])
 const k=filter.key||picks[0]?.[4]||''
 const [tip,credit]=guidance(k)
 const refs=['cricos','register','studyFind',...credit]
 const askPrice=/学费|多少钱|费用|收费/.test(q)
 const askGate=/录取|雅思|均分|英语|语言|成绩|截止|分数|条件|入学要求|门槛|几月|开学|能申|学分/.test(q)
 const scope=[filter.ids.map(nameOf).join('、'),filter.label,filter.level,filter.region].filter(Boolean).join(' · ')
 const title=scope|| (picks.length===1?nameOf(picks[0][1])+' · '+picks[0][0]:'全澳院校与课程')
 const counts=new Set(rows.map(r=>r[1])).size
 const lines=[]
 let lead=rows.length?'匹配 '+rows.length.toLocaleString('zh-CN')+' 条国际生课程登记，涉及 '+counts+' 个机构代码。'+(rows.length>picks.length?'下面是部分例子，不代表排名或录取建议。':''):'没有找到完全匹配的课程登记。这不能证明学校没有这个专业，方向也可能设在其他学位里。'
 if(!rows.length)lines.push('去掉学历或州的限制，再用英文课程名检索。若是主修方向，请到学校手册核对 major 或 specialisation。')
 if(noCourse.length)lines.push('当前条件下未匹配到 '+noCourse.map(nameOf).join('、')+'。不会用其他学校的条件补齐。')
 for(const r of picks)lines.push(nameOf(r[1])+' · '+r[2]+'\n'+fmt(r))
 if((filter.key||filter.codes.length)&&rows.length)lines.push(tip)
 if(/预算|人民币|万澳元/.test(q))lines.push('你的预算需要和专业一起核算。请说明币种、每年还是全程、是否包含生活费，在“预算计算”中用目标学校的年学费和个人租金试算。')
 if(askPrice||askGate||differentYear(q)){
  lines.unshift(lead)
  lead=differentYear(q)?'不能把数值照搬到你指定的年份。请按具体开学季向学校核对当年条件。':askGate?'这项具体要求没有完整收录，其他项目的分数不能直接套用。请按下列课程代码向院校核实。':'这些课程所问年份的逐项学费尚未入库。我可以给出注册信息，不能把登记费用当作当年学费。'
  if(askPrice)lines.push('请用课程代码确认国际生学费是按学分、按学年还是全程计价，并核对必缴附加费。确认年学费后，我可以按周租和生活费算预算。')
 }
 if(selectedIds.includes('00026A')&&k==='0603')refs.push('usNursing')
 if(selectedIds.includes('00213J')&&k==='02')refs.push('qutIT')
 if(selectedIds.includes('00116K')&&k.startsWith('0701'))refs.push('melTeach')
 if(/材料|清单/.test(q)){lines.push(topic('materials').lead);refs.push('apply')}
 if(!filter.level&&!filter.codes.length)lines.push('你准备读本科、硕士还是其他层级？确定学历后，可以继续缩小范围。')
 else if(!filter.ids.length&&!filter.codes.length)lines.push('可以补充目标学校或所在州。例如“只看维多利亚州”。')
 else if(filter.codes.length)lines.push('请用注册代码向招生办核对校区、入学季、先修和费用。不要发送个人证件。')
 lines.push('CRICOS 快照 '+meta.edition+'。登记周数不等于实际上课周数；已注册不保证本轮招生、职业认证或录取。')
 const follow=picks.slice(0,2).map((r,i)=>'第'+(i+1)+'个项目的要求呢？')
 if(!filter.level&&!filter.codes.length)follow.push('只看硕士')
 else follow.push('申请材料怎么准备？')
 return {...output(title,lead,lines,unique(refs),askPrice||askGate||!rows.length?'handoff':'directory',follow),directory:{...filter,shown:selected},matches:rows.length}
}


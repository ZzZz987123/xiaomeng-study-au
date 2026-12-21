import catalog from './catalog.json' with {type:'json'}
import guides from './guides.json' with {type:'json'}
import sources from './sources.json' with {type:'json'}
import persona from './persona.json' with {type:'json'}
import {num} from './budget.js'
export const {schools,courses}=catalog
export {guides,sources,persona}
export const school=id=>schools.find(s=>s.id===id)
export const course=id=>courses.find(c=>c.id===id)
export const topic=id=>guides.find(t=>t.id===id)
export const title=c=>school(c.school).name+' · '+c.title+'硕士'
export const feeText=c=>c.fee?'2027 国际生'+(c.id.startsWith('ns')?'首年':c.school==='mel'?'每 1 EFTSL（标准全日制学年）':'年度')+'参考学费 '+num(c.fee)+' 澳元':'未收录该项目当年国际生学费，请按入学年和学习负荷核价'
export const englishText=c=>c.ielts?'雅思学术类总分 '+c.ielts.toFixed(1)+'，四项各不低于 6.0'+(c.id.startsWith('ns')?'（按学院授课型标准，需查例外）':''):'校级英语页面列出一般要求，但该课程可能另有标准，请在课程页选国际生核查，不能按校级分数判断'
export const deadlineText=c=>c.deadline||(c.school==='uq'?'2027 年国际生常规截止日为第一学期 2026 年 11 月 30 日、第二学期 2027 年 5 月 31 日。请复查余位和最新调整。':'未收录这一轮的截止日。请查项目页的 How to apply，确认国际生轮次和名额。')
export function sortedSchools(q){
  return schools.map(s=>({id:s.id,at:q.search(new RegExp(s.aliases,'i'))})).filter(s=>s.at!==-1).sort((a,b)=>a.at-b.at).map(s=>s.id)
}
export const unique=xs=>[...new Set(xs)]
export const unsupported=/护理|医学|医科|法律|法学|建筑|土木|机械|电气|市场营销|人工智能硕士|AI硕士|法律硕士|数据科学|社会工作|工程学硕士|语言学|医学硕士|土木工程|航空|TESOL|设计硕士|传媒|金融|幼教|教育学|教师|社工|心理|经济学|商业分析|数据科学|数据分析|MBA|统计学|药学|工程硕士|体育|音乐|艺术|兽医|牙医|精算|工程管理|网络安全硕士|物理治疗|翻译硕士|供应链|会计硕士|人力资源|工程造价/i
const tech=/计算硕士|计算机|信息技术|电脑科学|应用人工智能|AI硕士|转码|程序员|编程|码农|学it|读it|it专业|it硕士|(?:^|[^a-z])(?:it|cs|mit|mcs)(?![a-z])|comput(?:ing|er science)|information technology|应用人工智能/i
const business=/accounting|商科|商业|管理(?:学|硕士)?|commerce|management|business|商学|会计|商学院/i
export function focus(raw,ctx={}){
  const q=raw.toLowerCase().replace(/\badelaide\b(?=\s+master\b)/g,'adelaide university').replace(/\b(uq|monash|unsw|unimelb|anu|uwa|adelaide)(?=\d{4}|mc-|mmgnt|maita|maacc|[cb]600\d)/gi,'$1 ').replace(/(?<=[\u4e00-\u9fff])\s+|\s+(?=[\u4e00-\u9fff])/g,'')
  const matches=courses.filter(c=>c.code&&new RegExp('(?<![a-z0-9])'+c.code+'(?![a-z0-9])','i').test(q))
  const schoolsNow=unique([...sortedSchools(q),...matches.map(c=>c.school)])
  const ids=schoolsNow.length?schoolsNow:ctx.schools||[]
  // The study target takes precedence over the applicant's previous discipline.
  const target=q.split(/想读|想学|想转|想申请|打算读|跨申|转读|要申|能申|可以申|转(?=it|cs|计算机|商科)|申请(?=[^?？]*(?:it|计算机|商科|硕士|商业|管理|会计|护理|幼教))/).at(-1)||q
  const track=matches[0]?.track||(/转IT|转码|转计算机|转信息技术/i.test(target)?'计算机':business.test(target)?'商科':tech.test(target)?'计算机':ctx.track)
  const previous=ctx.selected?.map(course).filter(Boolean)||[]
  const chosen=ids.flatMap(id=>{
    const byCode=matches.filter(c=>c.school===id)
    if(byCode.length)return byCode
    if(!schoolsNow.length&&!business.test(target)&&!tech.test(target)&&previous.length)return previous.filter(c=>c.school===id)
    const cs=courses.filter(c=>c.school===id&&c.track===track)
    if(id==='uq'&&track==='计算机'){
      if(previous.length===1&&previous[0].school===id&&!tech.test(target)&&!business.test(target)&&/这个|该项目|这个专业|原来|刚才|学费|英语/.test(q))return previous
      if(/5522|计算机科学|(?:^|[^a-z])(?:cs|mcs)(?![a-z])|computer science/i.test(target)&&!/(?:^|[^a-z])it(?![a-z])|信息技术/i.test(target))return [course('uqC')]
      return [course('uq')]
    }
    return cs
  })
  return {ids,track,chosen,explicit:!!schoolsNow.length, target,matched:matches.length>0,background:ctx.background||''}
}
export const output=(title,lead,details=[],refs=[],action='',follow=[])=>({title,lead,details,refs:unique(refs),action,follow})
export function clarify(f){
  if(f.ids.length){
    const list=courses.filter(c=>f.ids.includes(c.school))
    return output('先确定具体项目','同一所学校，不同项目的要求也会变。你想查哪一项？',
      list.map(c=>title(c)+' · '+c.en+(c.code?'（'+c.code+'）':'')),list.map(c=>c.id),'catalog',list.slice(0,3).map(c=>school(c.school).name+c.title+'硕士'+c.code+'申请条件'))
  }
  return output('再补充一个信息','你想查哪所大学、哪个课程？最好一起说明目标入学年份。',['目前收录澳洲八校的计算机和商科等硕士项目。本科可先查高考直入和衔接路径。'],['go'],'catalog',['昆大 5581 申请条件','蒙纳士 C6001 学费','悉尼大学高考直入'])
}
export function oneCourse(c,q,background=''){
  const price=/tuition|fees|费用|学费|多少钱|贵不贵/i.test(q),language=/雅思|英语|语言|小分|ielts/i.test(q)
  const time=/截止|几号|ddl|哪天|来得及|申请时间|开学|入学时间/i.test(q)
  const points=[c.entry,c.advice,englishText(c)+'。',feeText(c)+'。']
  if(time)points.push(deadlineText(c))
  const first=price?3:language?2:time?4:0
  let [lead]=points.splice(first,1)
  if(/pte|托福|toefl|豁免/i.test(q)){
    points.unshift(lead)
    lead=/pte/i.test(q)&&c.pte?c.pte:'我没有核实该项目这项考试或豁免的具体条件，不能从雅思分数直接推算。请以校方英语页面的对应考试版本为准。'
  }
  if(c.id==='uq'&&background==='计算机相关')points.unshift('按你填写的背景，先查本科专业是否被排除，另可对照 5522。')
  if(c.id==='moh'&&background==='非计算机专业')points.unshift('按你填写的非计算机背景，建议先看 2 年路径，短学制要另审先修课。')
  if(price&&c.fee)points.unshift('费用按当年全日制口径列出，后续年度可能调整，另计生活费、保险等。')
  if(language&&c.ielts&&/5\.5|5分|[45]\.0/.test(q))points.unshift('若你说的是单项低于 6.0，按这条标准就没有满足单项要求，请向校方确认重考或衔接途径。')
  if(c.id==='uq'&&/(本[科身]|学的|学过).{0,9}(?:计算机|软件|信息技术|cs|it)/i.test(q)&&!/非|不是|没有/.test(q))points.unshift('你的本科描述可能落在排除范围内，建议先让学院核对专业归类，再查 5522。')
  return output(title(c)+(c.code?' · '+c.code:''),lead,[c.en+' ｜ '+c.duration+' ｜ '+c.intake,...points,'这里是申请门槛，原始成绩由学校换算。满足最低要求仍需学校审理。'],c.refs,price?'money':'course',c.id==='uq'?['再看看昆大 5522','截止日期呢？','帮我做预算']:['学费多少？','雅思要求呢？','申请材料清单'])
}
export function compare(chosen){
  const pair=chosen.slice(0,3)
  const contrast=pair.some(c=>c.id==='uq')?'先看本科专业。昆大 5581 排除部分计算机相关背景，跨专业和科班申请人应该分开筛。':'先核对学术路径，再看总投入。不同学校的分数不能直接等比例比较。'
  return output('对比 '+pair.length+' 个项目',contrast,pair.map(c=>title(c)+' '+c.code+' ｜ '+c.duration+'\n'+c.entry+'\n'+englishText(c)+'。'+feeText(c)+'。'),pair.flatMap(c=>c.refs),'compare',pair.map(c=>school(c.school).name+c.title+'硕士 '+c.code+' 申请条件'))
}

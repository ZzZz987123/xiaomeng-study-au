import {schools,courses,course,school,title,feeText,englishText} from './knowledge.js'
import {caps,defaults,calculate,num} from './budget.js'
import {icon} from './art.js'
import {$,esc,btn,notice,refs,dialog,download} from './ui.js'
const opts=(data,val)=>data.map(([v,t])=>'<option value="'+esc(v)+'" '+(val===v?'selected':'')+'>'+esc(t)+'</option>').join('')
const head=(a,b)=>'<div class="toolhead"><h1>'+a+'</h1><p>'+b+'</p></div>'
const picked=new Set()
let query='',filter=''
function renderPrograms(){
  const list=courses.filter(c=>(!filter||filter===c.track)&&[title(c),c.en,c.code,c.track,school(c.school).city,school(c.school).short,school(c.school).aliases].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  $('#programs').innerHTML=list.map(c=>{
    const s=school(c.school), on=picked.has(c.id)
    return '<article class="program '+(on?'selected':'')+'"><div class="between"><span class="tag">'+s.short+'</span><small>'+icon('MapPin',14)+s.city+'</small></div><h3>'+s.name+'</h3><p>'+c.title+'硕士 '+c.code+'</p><small>'+c.duration+' · '+c.track+'</small><div class="between">'+btn('detail','查看详情','BookOpen','plain',c.id)+btn('pick',on?'已选':'对比',on?'Check':'Plus','soft',c.id)+'</div></article>'
  }).join('')||'<p>精研项目中没有匹配。<button class="soft" data-do="directory">到全澳院校中搜索</button></p>'
  $('#comparebar').innerHTML='<span>已选 '+picked.size+' / 3</span>'+btn('resetPick','清空','','plain')+btn('compare','开始对比','Scale','primary')
  $('#comparebar button:last-of-type').disabled=picked.size<2
}
function catalog(){
  $('#tools').innerHTML=head('精研项目对比','八校精选 · '+courses.length+' 个硕士项目。点击上方“全澳院校”可查其他学校或专业。')+
   '<div class="filters"><label class="search">'+icon('Search')+'<input id="search" placeholder="搜精研学校、城市或代码" aria-label="搜索项目" value="'+esc(query)+'"></label><select id="track" aria-label="筛选专业">'+opts([['','全部方向'],['计算机','计算机'],['商科','商科']],filter)+'</select><div class="line" id="comparebar"></div></div><section id="programs"></section><p class="note">展示已核实的样本项目，各校还有其他专业。点击详情可前往院校官网。</p>'
  $('#search').oninput=e=>{query=e.target.value;renderPrograms()}
  $('#track').onchange=e=>{filter=e.target.value;renderPrograms()}
  renderPrograms()
}
export function selectProgram(id){
  if(picked.has(id))picked.delete(id)
  else if(picked.size===3){notice('一次最多对比三个项目');return}
  else picked.add(id)
  renderPrograms()
}
export function clearPick(){picked.clear();renderPrograms()}
export const selected=()=>[...picked]
export function picker(){
  const options=courses.map(c=>[c.id,title(c)+' '+c.code])
  dialog('选择两个项目','<div class="formgrid">'+['uq','moh'].map((id,i)=>'<label>项目 '+(i+1)+'<select id="choice'+i+'">'+opts(options,id)+'</select></label>').join('')+'</div><div class="actions">'+btn('doCompare','查看对比','Scale','primary')+btn('catalog','查看院校库','University')+'</div>',true)
}
const fields=[['tuition','全年学费','澳元'],['rent','每周房租','澳元'],['weeks','租住周数','周'],['living','每月非房租生活费','澳元'],['other','保险、机票等其他支出','澳元'],['rate','假设汇率','元人民币 / 澳元']]
let values={...defaults},feeId=''
export function money(input,selectedCourse){
  if(input){
    values={...defaults,...input}
    feeId=selectedCourse?.fee&&selectedCourse.fee===values.tuition?selectedCourse.id:''
  }
  $('#tools').innerHTML=head('留学预算','把不同周期的费用换算成一年的支出。未提供的项目采用可修改的示例值。')+
   '<div class="budget"><section class="surface"><label>参考项目<select id="schoolFee">'+opts([['','自定义年学费'],...courses.filter(c=>c.fee).map(c=>[c.id,title(c)+' · 2027'])],feeId)+'</select></label><div class="formgrid">'+fields.map(([k,t,u])=>'<label>'+t+'<span class="field"><input name="'+k+'" type="number" min="'+(k==='weeks'?1:k==='rate'?0.01:0)+'" max="'+caps[k]+'" step="'+(k==='weeks'?1:.01)+'" required value="'+values[k]+'"><small>'+u+'</small></span></label>').join('')+'</div><div class="actions">'+btn('resetMoney','恢复示例','RotateCcw','plain')+btn('saveMoney','导出预算','Download')+'</div></section><section class="surface cost" id="result" aria-live="polite"></section></div>'+
   '<p class="note">生活费按 12 个月计。数字用于规划，示例周租、生活费和汇率均为假设。押金与预付租金另做现金安排，避免重复加总。实际收费及签证资金标准请另外核实。</p><div id="budgetrefs"></div>'
  $('#schoolFee').onchange=e=>{
    feeId=e.target.value
    if(feeId)$('[name=tuition]').value=course(feeId).fee
    update()
  }
  for(const el of document.querySelectorAll('.budget input'))el.oninput=()=>{if(el.name==='tuition')$('#schoolFee').value=feeId='';update()}
  update()
}
function update(){
  let invalid=''
  for(const [k,t] of fields){
    const el=$('[name='+k+']')
    if(!el.validity.valid)invalid=t+'请输入 '+el.min+'～'+el.max+' 之间的有效数值。'
    else values[k]=el.valueAsNumber
  }
  $('#budgetrefs').innerHTML=refs([...(feeId?course(feeId).refs:[]),'money','budget'])
  $('[data-do=saveMoney]').disabled=!!invalid
  if(invalid){$('#result').textContent=invalid;return}
  const {total,cny,parts}=calculate(values)
  $('#result').innerHTML='<h3>预计全年支出</h3><strong>A$ '+num(total)+'</strong><p>约合人民币 '+num(cny)+' 元</p><div class="segments">'+parts.map((v,i)=>'<i class="b'+i+'" style="width:'+(v/(total||1)*100)+'%"></i>').join('')+'</div>'+['学费','房租 × '+values.weeks+' 周','生活费 × 12 个月','其他支出'].map((t,i)=>'<div class="between"><span><b class="b'+i+'"></b>'+t+'</span><span>$ '+num(parts[i])+'</span></div>').join('')
}
export function saveBudget(){
  download(['小梦 · 预算试算（非报价）',feeId?title(course(feeId))+' · 2027':'自定义',...fields.map(([k,t,u])=>t+' '+values[k]+' '+u),$('#result').innerText,$('#tools .note').innerText,...[...document.querySelectorAll('#budgetrefs a')].map(a=>a.href)].join('\n'),'小梦-留学预算')
}
const steps=[
 ['定位和选校',['确定目标学历、方向与开学季','按项目核对先修课、学制和国际生费用','记录申请、补件和奖学金截止日'],['apply','scholar']],
 ['整理申请材料',['准备成绩单、评分说明和学历或在读证明','核对翻译认证及英语单项要求','按项目准备大纲、简历、文书或推荐信','通过官方渠道递交并保存回执'],['apply']],
 ['录取与签证',['核对录取条件、接受期限和退款规则','按要求补件、接受录取并核对 CoE','确认 OSHC 覆盖日期及个人签证材料','按要求递交真实资料并留意补件通知'],['steps','list','insurance']],
 ['出发与落地',['确认签证批准信息与入境要求','核实住宿、合同、交通和第一晚安排','备份材料，确认选课与迎新时间'],['house','arrival']]
]
const done=new Set()
function progress(){
  const n=steps.flatMap(s=>s[1]).length
  $('#total').textContent=done.size+' / '+n+' 项已完成'
  $('#progress').style.width=(100*done.size/n)+'%'
}
export function checklist(){
  $('#tools').innerHTML=head('申请清单','按普通授课型项目整理，实际材料以课程和个人签证清单为准。')+'<div class="between"><strong id="total"></strong>'+btn('saveCheck','导出清单','Download')+'</div><div class="meter"><i id="progress"></i></div><div class="checkgrid">'+steps.map(([t,items,links],i)=>'<section class="surface"><h3><span class="tag">0'+(i+1)+'</span>'+t+'</h3>'+items.map((label,j)=>'<label class="todo"><input type="checkbox" value="'+i+j+'" '+(done.has(i+''+j)?'checked':'')+'>'+label+'</label>').join('')+refs(links)+'</section>').join('')+'</div><p class="note">进度只在当前页面保留。刷新或关闭前可导出为文本。</p>'
  progress()
  for(const el of document.querySelectorAll('.todo input'))el.onchange=()=>{if(el.checked)done.add(el.value);else done.delete(el.value);progress()}
}
export const saveCheck=()=>download(steps.map(([t,items],i)=>t+'\n'+items.map((s,j)=>(done.has(i+''+j)?'☑ ':'☐ ')+s).join('\n')).join('\n\n'),'小梦-申请清单')
export const tools={catalog,money,check:checklist}
export function profileForm(profile){
  const choices=[['track','意向方向',['暂未确定','计算机','商科']],['background','本科背景',['暂未填写','计算机相关','非计算机专业']],['school','意向学校',['暂未确定',...schools.map(s=>s.name)]]]
  dialog('填写咨询背景','<p>只在本次对话中使用。可以仅选一项，具体问题中的学校与方向优先。</p><div class="stack">'+choices.map(([k,l,list])=>'<label>'+l+'<select id="p-'+k+'">'+opts(list.map((v,i)=>[i?v:'',v]),profile[k])+'</select></label>').join('')+'</div><div class="actions">'+btn('setProfile','应用背景','Check','primary')+btn('clearProfile','清除')+'</div>')
}
export const readProfile=()=>Object.fromEntries(['track','background','school'].map(k=>[k,$('#p-'+k).value]))
export function profileContext(p){
  const id=schools.find(s=>s.name===p.school)?.id
  return {track:p.track,schools:id?[id]:[],background:p.background}
}

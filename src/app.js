import {directory,nationalTools} from './directory.js'
import {providers,row,courseLink,nameOf,fieldKeys,nameFor} from './registry.js'
import {ask,isPrivate} from './agent.js'
import {course,school,courses,title,sources,persona} from './knowledge.js'
import {icon,guideArt} from './art.js'
import {mountKoala} from './koala.js'
import {$,esc,btn,refs,notice,dialog,close,download,detail,copy} from './ui.js'
import {tools,selectProgram,clearPick,selected,picker,profileForm,readProfile,profileContext,money,saveBudget,saveCheck} from './panels.js'

const modes=[['home','留学咨询','MessagesSquare'],['directory','全澳院校','Globe'],['catalog','精研对比','University'],['money','预算计算','Calculator'],['check','申请清单','ClipboardList']]
const $input=$('#question')
let homeScreen=true
$('nav').innerHTML=modes.map(([name,label,symbol])=>btn(name,label,symbol,'nav')).join('')
$('#guides').innerHTML=persona.guides.map(([label,q],i)=>'<button data-do="example" data-v="'+i+'"><div class="between">'+guideArt(i)+icon('ArrowUpRight',20)+'</div><strong>'+label+'</strong><p>'+esc(q)+'</p></button>').join('')
const blank=()=>({turns:[],profile:{},ctx:{},draft:''})
const history=[]
let chat=blank(),busy=false
function navigate(mode,extra){
  close()
  $('#home').hidden=mode!=='home'
  $('#tools').hidden=mode==='home'
  for(const el of document.querySelectorAll('nav button')){
    if(el.dataset.do===mode)el.setAttribute('aria-current','page')
    else el.removeAttribute('aria-current')
  }
  if(mode==='home')render(extra?.append===true)
  else if(mode==='money')money(extra?.inputs,course(extra?.selected?.[0]))
  else if(mode==='directory')directory(extra)
  else tools[mode]()
  window.scrollTo(0,0)
}
function followButton(t){return btn('question',t,'ArrowUpRight','suggest',t)}
function actions(a,i){
  const ids=a.exampleIds||a.ctx.selected||[]
  const list={
    money:btn('estimate','打开预算计算','Calculator','soft',i),
    catalog:btn('catalog','查看院校库','University'),
    check:btn('check','打开申请清单','ClipboardList'),
    handoff:btn('referral','生成人工核实清单','NotebookPen','soft',i),
    compare:btn('detail','逐项对比','Scale','soft',ids.slice(0,3).join(',')),
    course:btn('detail','项目详情','BookOpen','soft',ids[0])
  }
  const links=a.directory?btn('openDirectory','筛选全部匹配','Search','soft',i)+(a.directory.shown||[]).map(id=>btn('dbdetail',id,'BookOpen','plain',id)).join(''):''
  return links+(list[a.action]||'')+btn('copy','复制回答','Copy','plain',i)+btn('explain','回答依据','BookOpenCheck','plain',i)
}
function answerHtml({q,a},i){
  return '<article class="turn"><div class="mine">'+esc(q)+'</div><div class="theirs"><img class="avatar" alt="小梦"><div class="answer"><h3>'+esc(a.title)+'</h3><p class="lead">'+esc(a.lead)+'</p><ul>'+a.details.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'+refs(a.refs)+'<div class="actions">'+actions(a,i)+'</div></div></div></article>'
}
function render(append=false){
  const last=homeScreen?null:chat.turns.at(-1)
  $('#home').classList.toggle('chat',!!last)
  $('.hero').hidden=!!last
  $('#conversation').hidden=!last
  $('#examples').hidden=!!last
  const label=Object.values(chat.profile).filter(Boolean).join(' · ')
  $('[data-do=profile] span').textContent=label||'填写背景'
  $('[data-do=profile]').title=label
  const root=$('#messages')
  if(last){
    const partial=append&&root.querySelectorAll('.turn').length===chat.turns.length-1
    root.querySelector('.follow')?.remove()
    if(!partial)root.replaceChildren()
    const turns=partial?answerHtml(last,chat.turns.length-1):chat.turns.map(answerHtml).join('')
    root.insertAdjacentHTML('beforeend',turns+'<div class="follow">'+last.a.follow.map(followButton).join('')+'</div>')
  }else root.replaceChildren()
  $input.placeholder=last?'继续提问…':(innerWidth<=680?'聊聊你的背景、目标院校或预算…':'试试“悉大护理硕士”或“昆士兰科技大学学什么专业”…')
  $input.value=chat.draft
  fit()
}
function fit(){
  $input.style.height='auto'
  $input.style.height=Math.min($input.scrollHeight,125)+'px'
}
function textAnswer(a){
  return [a.title,a.lead,...a.details,...a.refs.map(k=>sources[k].join('  ')),...(a.directory?.shown||[]).map(courseLink)].join('\n')
}
function lastTop(){
  const el=$('.turn:last-of-type')
  if(el)window.scrollTo(0,el.getBoundingClientRect().top+window.scrollY-127)
}
async function send(raw){
  const q=raw.trim().slice(0,500)
  if(!q){$input.focus();notice('请先输入想咨询的问题');return}
  if(busy)return
  busy=true
  const owner=chat
  $('#send').disabled=true
  try{
    if(isPrivate(q.normalize('NFKC'))){
      close();notice('请删去联系方式、账号或证件号码后再提问');$input.focus();return
    }
    const a=await ask(q,{...profileContext(chat.profile),...chat.ctx})
    if(owner!==chat)return
    if(chat.turns.length===0)history.unshift(chat)
    chat.turns.push({q,a});chat.ctx=a.ctx;chat.draft='';homeScreen=false
    navigate('home',{append:true})
    lastTop()
  }catch(err){
    console.error('Consultation failed',err?.name,err?.message)
    notice('本次检索未完成，可重试或从院校库查询。')
  }finally{busy=false;$('#send').disabled=false}
}
function newChat(){
  homeScreen=true;chat=blank();navigate('home');$input.focus({preventScroll:true})
}
function showHistory(){
  dialog('会话记录','<p>仅保存在本页内存中，刷新或关闭后清空。</p>'+history.map((c,i)=>'<div class="record">'+btn('resume',c.turns[0].q,'MessagesSquare','plain',i)+'<span>'+c.turns.length+' 轮</span>'+btn('delete','删除','Trash2','plain',i)+'</div>').join('')+(history.length?'':'<p>暂无记录。发送第一条问题后，记录会显示在这里。</p>')+'<div class="actions">'+btn('new','新对话','Plus','primary')+'</div>')
}
function about(){
  dialog('关于小梦','<p>小梦是面向中国学生的澳洲留学咨询助手。全澳院校覆盖 CRICOS 的 1,543 个机构代码和 24,917 条未标记过期的课程。精研对比另含 '+courses.length+' 个硕士项目的学术路径和参考学费。</p><h3>回答从哪里来</h3><p>我用 LangGraph 编排本地检索、项目比对和计算。答案依据已整理的官方资料，不连接实时大模型。全国名录为 2026-12-01 快照，精研资料核对日期为 '+persona.updated+'，较早版本会单独标注。</p><h3>何时需要人工核实</h3><p>申请资格、录取结果、移民个案和实时数据需要向学校或有资格的专业人士确认。点击来源会联网打开官网。这里没有在线人工客服。</p><p>对话和背景只留在本页，刷新后清空。请勿输入证件、账号或联系方式。</p><div class="actions">'+btn('library','查看资料来源','BookOpen')+btn('question','人工核实','UserRound','soft','找人工咨询')+'</div>')
}
function library(){
  dialog('官方资料来源','<p>点击链接核对国际学生类别、专业路径和入学年份。官网更新后以新页面为准。</p>'+refs(Object.keys(sources).filter(k=>!['langgraph','three'].includes(k))),true)
}
function explain(i){
  const {a}=chat.turns[i]
  const routes={directory:'核对 CRICOS 注册课程、学历及教学州，区分登记与录取条件',catalog:'匹配学校与项目，查找课程记录',guide:'查找相应主题的留学指南',budget:'识别费用单位并执行预算计算',safe:'检查适用范围，处理问候或转人工核实'}
  const {priority,ruleId,reason,entities:e}=a.trace
  const labels={tuition:'学费',rent:'周租',weeks:'周数',living:'月生活费',rate:'汇率',other:'其他费用'}
  const facts=[e.schools?.length?'机构 '+e.schools.join('、'):'',e.programs?.map(course).filter(Boolean).map(title).join('、'),
    e.courseCodes?.join('、'),e.cricos?.join('、'),e.discipline,e.level,e.region,e.years?.map(y=>y+' 年').join('、'),
    e.budget?.map(k=>labels[k]).join('、')].filter(Boolean)
  const methods=[facts.length?'识别到 '+facts.join(' · '):routes[a.trace.route],
   'P'+priority+' · '+ruleId+' ｜ '+reason,
   a.refs.length?'可打开下列资料，核实适用对象和日期。':'本条没有引用录取或政策结论。']
  dialog('回答依据','<p>本地咨询 · '+persona.updated+'</p><ol>'+methods.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'+refs(a.refs)+'<p class="note">部分官网需切换到国际生并选择入学年份。费用为当时公示的参考值，链接中的实时页面可能已更新。</p>')
}
function referral(i){
  const {q,a}=chat.turns[i]
  const visa=a.refs.some(k=>['visa','help','gs','list'].includes(k))&&/签|移民|永居|pr/i.test(q)
  const offices=visa?'澳大利亚内政部、注册移民代理或澳大利亚法律从业者':/租房|押金|住宿/.test(q)?'学校住宿办公室或所在州租务机构':'目标院校国际招生办公室'
  const prompts=visa?['应核对的签证条件和处理期限','已有正式通知和仍需补充的真实材料','有资格协助个案的确认渠道']:['适用的年份、对象和具体条件','所需证明、提交渠道和时间限制','是否有可核对的官方书面说明']
  const note=['咨询对象　'+offices,'待核实问题　'+q,'相关项目　'+(a.directory?.shown?.map(id=>nameOf(row(id)[1])+' '+row(id)[2]+' '+id).join('、')||(a.ctx.selected||[]).map(id=>title(course(id))).join('、')||'请补充具体学校及课程'),...prompts.map((s,j)=>(j+1)+'. '+s),'请通过正规渠道核实。请勿在初次咨询中发送敏感证件。'].join('\n')
  dialog('人工核实清单','<p>这是可编辑的咨询草稿。内容不会自动发送。</p><textarea class="long" maxlength="2000" id="brief">'+esc(note)+'</textarea>'+refs(a.refs)+'<div class="actions">'+btn('saveBrief','下载清单','Download','primary')+btn('copyBrief','复制','Copy')+'</div>')
}
const commands={
  ...nationalTools,directory:()=>navigate('directory',{}),openDirectory:i=>navigate('directory',chat.turns[i].a.directory),
  home:()=>{if(!$('#home').hidden&&!homeScreen)newChat();else{navigate('home');if(!homeScreen)lastTop()}}, new:newChat, catalog:()=>navigate('catalog'),money:()=>navigate('money'), check:()=>navigate('check'),
  history:showHistory,about,library,close,picker,
  profile:()=>profileForm(chat.profile),
  setProfile:()=>{chat.profile=readProfile();chat.ctx={};close();render();$input.focus({preventScroll:true})},
  clearProfile:()=>{chat.profile={};chat.ctx={};close();render()},
  resume:i=>{homeScreen=false;chat=history[i];navigate('home');lastTop()},
  delete:i=>{const [c]=history.splice(Number(i),1);if(c===chat){homeScreen=true;chat=blank();render()}showHistory()},
  askCourse:id=>{const c=course(id);send(school(c.school).name+' '+c.title+'硕士 '+c.code+' 申请条件')},
  doCompare:()=>{const a=$('#choice0').value,b=$('#choice1').value;if(a===b){$('#choice1').focus();$('#choice1').setCustomValidity('请改选另一个项目');$('#choice1').reportValidity();$('#choice1').onchange=()=>$('#choice1').setCustomValidity('');return}detail([a,b])},
  question:send,example:i=>send(persona.guides[i][1]),pick:selectProgram,resetPick:clearPick,compare:()=>detail(selected()),
  detail:ids=>detail(ids.split(',')),estimate:i=>navigate('money',chat.turns[i].a.ctx),resetMoney:()=>money({}),saveMoney:saveBudget,saveCheck,
  explain,referral,copyBrief:()=>copy($('#brief').value),saveBrief:()=>download($('#brief').value,'小梦-人工核实清单'),
  copy:i=>copy(textAnswer(chat.turns[i].a)),
  export:()=>download('小梦 · 留学咨询记录\n资料核对日 '+persona.updated+'\n\n'+chat.turns.map(({q,a})=>'咨询　'+q+'\n'+textAnswer(a)).join('\n\n'),'小梦-咨询记录')
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-do]')
  if(button&&!button.disabled)commands[button.dataset.do]?.(button.dataset.v)
  if(e.target===$('#modal')&&e.target.matches('dialog[open]')){
    const b=e.target.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()
  }
})
$('#composer').onsubmit=e=>{e.preventDefault();send($input.value)}
$input.oninput=()=>{chat.draft=$input.value;fit()}
$input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send($input.value)}}
navigate('home')
document.documentElement.style.setProperty('--avatar','url("'+$('#model img').src+'")')
mountKoala($('#model'))


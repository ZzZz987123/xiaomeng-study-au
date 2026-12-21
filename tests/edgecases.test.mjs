import assert from 'node:assert/strict'
import test from 'node:test'
import {ask,isPrivate} from '../src/agent.js'
import {estimate,amounts,calculate} from '../src/budget.js'
import {courses,guides,persona,sources,school} from '../src/knowledge.js'
import {createIndex} from '../src/retriever.js'

test('非授权学校和请求必须保留边界',async()=>{
 for(const q of ['QUT学费','麦考瑞商科申请条件','我想报悉大金融硕士','拒签史会有影响吗','蒙纳士 2029 年 IT 学费','昆大9999学费']){
  const a=await ask(q)
  assert.ok(['handoff','catalog'].includes(a.action),q)
  assert.doesNotMatch(a.lead,/60,952|57,540/)
 }
})
test('学费数字和身份信息分开',()=>{
 assert.deepEqual(amounts('昆大5581学费2027'),{})
 assert.equal(amounts('年学费5.2万').tuition,52000)
 assert.equal(estimate('学费一年5万，周租400').total,70800)
 assert.equal(amounts('学费 A$50,000').tuition,50000)
 assert.ok(isPrivate('联系 abc@example.com'))
 assert.ok(!isPrivate('预算 100000 澳元'))
})
test('货币和周期不明时不合并',async()=>{
 for(const s of ['房租2000','房租一个月2000，学费5万','学费5万，周租500，租104周','周租500，租2.5周','年学费50000 USD','房租每月500','学费5万美元','年学费30万人民币','周租-50','每学期学费25000','学费60000，周租200，租70周'])assert.equal(estimate(s),null,s)
 assert.match((await ask('年学费5万、房租2000、每月生活费900')).lead,/租金周期/)
 assert.match((await ask('学费5万，周租500，租104周')).lead,/分年/)
 assert.equal(amounts('一周房租450，生活费1000一个月').living,1000)
 assert.equal(estimate('租金每周400，租期46周，每月生活费1000澳币').total,30400)
 assert.equal(estimate('周租500，租期46周').monthlyRent,23000/12)
})
test('预算计算不重复计入预付租金',()=>{
 const {total,parts,cny}=calculate({tuition:65000,weeks:49,rent:370,living:900,other:1500,rate:4.5})
 assert.deepEqual(parts,[65000,18130,10800,1500])
 assert.equal(total,95430)
 assert.equal(cny,429435)
})
test('仅用索引检索未完全相同的短问法',()=>{
 const retrieve=createIndex(guides)
 for(const [q,t] of [['住宿怎么找呢','rent'],['什么叫留位费','offer'],['找实习怎么办','support'],['留学生活费预算','money'],['学费减免申请','grant']])assert.equal(retrieve(q)[0].label,t,q)
})
test('按学校及项目名选择时，不能串到另一个项目',async()=>{
 for(const c of courses){
  const a=await ask(school(c.school).name+c.title+'硕士'+c.code+'学费')
  assert.equal(a.ctx.selected?.[0],c.id,c.id)
  assert.ok(a.lead.includes(c.fee.toLocaleString('en-US')),c.id)
 }
})
test('内置引导及主题均有完整可访问的来源与可点击追问',async()=>{
 for(const q of [...guides.map(t=>t.seeds[0]),...persona.guides.map(g=>g[1])]){
  const a=await ask(q)
  assert.ok(Array.isArray(a.follow))
  assert.ok(a.refs.every(k=>Object.hasOwn(sources,k)))
 }
})
test('多轮只在传入的上下文中生效',async()=>{
 const first=await ask('昆大 5522')
 const a=await ask('语言要求呢',first.ctx)
 const b=await ask('语言要求呢')
 assert.deepEqual(a.ctx.selected,['uqC'])
 assert.ok(!b.ctx.selected?.length)
})

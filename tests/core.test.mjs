import test from 'node:test'
import assert from 'node:assert/strict'
import {ask} from '../src/agent.js'
import {sources,persona,courses} from '../src/knowledge.js'
import {calculate,defaults} from '../src/budget.js'
const demo=persona.guides.map(([_,q])=>q)
for(const [q,expected,ref] of [
  [demo[0],/对比/,'moh'],[demo[1],/70,800/,'money'],[demo[2],/成绩单/,'apply'],[demo[3],/4 周/,'nsw'],
  ['我之前被拒签过，再申请能过吗？',/不能评估/,'help'],['想找人工',/不会真的发送/,'apply'],
  ['昆大5581学费',/60,952/,'uq'],['周租450，每月生活费900，学费5万',/84,200/,'money'],
  ['悉尼大学计算机科学硕士的入学条件',/最低平均分 65/,'us'],
  ['本科是商科，想转IT，蒙纳士怎么申请',/C6001/,'moh'],
  ['新南商科雅思',/7\.0/,'nsEN'],['西澳大学IT学什么数学',/Mathematics Methods/,'wa'],
  ['昆大计算机科学硕士',/5522/,'uqC'],['如何准备GS',/150/,'gs'],['打工时长',/48/,'work']
])test(q,async()=>{
  const r=await ask(q)
  assert.match([r.title,r.lead,...r.details].join('\n'),expected)
  assert.ok(r.refs.includes(ref),'Expected official source '+ref)
  assert.ok(r.refs.every(id=>sources[id]))
})
test('对话中切换学校',async()=>{
  let a=await ask('昆大5581有哪些申请条件')
  a=await ask('学费呢',a.ctx)
  assert.match(a.lead,/60,952/)
  const b=await ask('蒙纳士呢',a.ctx)
  assert.deepEqual(b.ctx.selected,['moh'])
})
test('预算工具和数据一致',()=>{
  assert.equal(calculate(defaults).total,87500)
  for(const c of courses) assert.ok(c.refs.every(key=>sources[key]?.[1].startsWith('https:')))
})

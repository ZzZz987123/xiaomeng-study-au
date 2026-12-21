import fs from 'node:fs'
import {ask} from '../src/agent.js'
import {sources,courses,schools,school,guides,persona} from '../src/knowledge.js'
import cases from './cases.json' with {type:'json'}
import assert from 'node:assert/strict'

export async function evaluate(){
 const rows=[]
 for(const test of cases){
  const previous=test.prev?rows[test.prev-1].response.ctx:{}
  const response=await ask(test.q,previous)
  const full=[response.title,response.lead,...response.details].join('\n')
  const missing=test.include.filter(x=>!full.includes(x))
  const refsMissing=test.refs.filter(k=>!response.refs.includes(k))
  if(missing.length||refsMissing.length) console.log('CHECK',test.id,test.q,missing,refsMissing,response.title, response.lead)
  rows.push({...test,response,missing,refsMissing,pass:!missing.length&&!refsMissing.length})
 }
 return rows
}
export async function checkFacts(){
 assert.equal(schools.length,8)
 assert.equal(new Set(courses.map(c=>c.id)).size,courses.length)
 assert.equal(persona.guides.length,4)
 for(const [label,url] of Object.values(sources)){
  assert.ok(label&&new URL(url).protocol==='https:')
 }
 for(const t of [...courses,...guides]) for(const ref of t.refs)assert.ok(sources[ref],ref)
 for(const c of courses){
  assert.ok(c.fee>0)
  const response=await ask(school(c.school).name+' '+c.title+'硕士 '+c.code+' 申请条件')
  assert.equal(response.trace.route,'catalog',c.id)
  assert.equal(response.ctx.selected[0],c.id,c.id)
  assert.ok(response.refs.includes(c.id))
 }
}
const results=await evaluate()
fs.mkdirSync('work',{recursive:true})
fs.writeFileSync('work/results.json',JSON.stringify({date:new Date().toISOString(),results},null,2))
console.log('Answer + evidence checks',results.filter(r=>r.pass).length,'/',results.length)
await checkFacts()
console.log('Project entry checks',courses.length)
assert.ok(results.every(r=>r.pass))

import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
const host='http://127.0.0.1:42391'
const args=['node_modules/@langchain/langgraph-cli/dist/cli/cli.mjs','dev','--no-browser','--no-reload','--host','127.0.0.1','--port','42391']
const proc=spawn(process.execPath,args,{windowsHide:true,env:{...process.env,LANGCHAIN_TRACING_V2:'false',LANGSMITH_TRACING:'false',LANGGRAPH_CLI_NO_ANALYTICS:'1',LANGGRAPH_NO_ANALYTICS:'1'}})
let log=''
for(const pipe of [proc.stderr,proc.stdout])pipe.on('data',chunk=>{log+=chunk.toString();process.stdout.write(chunk)})
const call=async(path,body)=>{
 const res=await fetch(host+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('Local status '+res.status+' '+(await res.text()).slice(0,480))
 return res.json()
}
try{
 let ready=false
 for(let i=0;i<90&&proc.exitCode===null;i++){
  try{const res=await fetch(host+'/ok');if(res.ok){ready=true;break}}catch{}
  await pause(400)
 }
 assert.ok(ready,'local endpoint did not start')
 const list=await call('/assistants/search',{graph_id:'xiaomeng'})
 assert.equal(list[0].graph_id,'xiaomeng')
 const probes=[]
 for(const q of ['昆大5581学费','周租450，每月生活费900，学费5万','有过拒签可以保证下签吗']){
   const a=await call('/runs/wait',{assistant_id:'xiaomeng',input:{q,ctx:{}}})
   assert.ok(a.result?.lead,JSON.stringify(a).slice(0,300))
   probes.push({q,answer:a.result.lead,trace:a.result.trace,refs:a.result.refs})
 }
 console.log(JSON.stringify(probes,null,2))
 fs.mkdirSync('work',{recursive:true})
 fs.writeFileSync('work/platform.json',JSON.stringify({date:new Date().toISOString(),server:'LangGraph.js CLI '+JSON.parse(fs.readFileSync('node_modules/@langchain/langgraph-cli/package.json')).version,endpoint:host,graph:list[0].graph_id,probes},null,2))
}finally{
 proc.kill()
 fs.writeFileSync('work/platform.log',log)
}

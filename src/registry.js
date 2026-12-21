import {gunzipSync,strFromU8} from 'three/addons/libs/fflate.module.js'
import {schoolData,courseData} from './registry-data.js'
import meta from './registry-meta.json' with {type:'json'}
import fields from './fields.json' with {type:'json'}
import {aliases,coreIds,levelNames,studyLevels,terms,regionNames} from './aliases.js'
export {fields,meta,aliases,coreIds,levelNames,studyLevels,regionNames}
const unpack=x=>JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(x),c=>c.charCodeAt(0)))))
export const providers=unpack(schoolData)
export const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
export const fieldKeys=Object.keys(fields).sort()
export const broad=fieldKeys.filter(k=>k.length===2)
export const nameFor=k=>fields[k]?.[0]||fields[k.slice(0,4)]?.[0]||fields[k.slice(0,2)]?.[0]||'未细分'
export const nameOf=i=>aliases[providers[i][0]]?.split('|')[0]||providers[i][1]
export const places=providers.map(([id,name,brand],i)=>({i,id,terms:[id,name,brand,...(aliases[id]||'').split('|')].filter(Boolean).map(norm)}))
let records,byCode
export function allRows(){
 if(!records){
  records=unpack(courseData)
  byCode=new Map(records.map((r,i)=>[r[0],i]))
 }
 return records
}
export function row(code){const data=allRows();return data[byCode.get(code)]}
export const titleFor=r=>nameOf(r[1])+' · '+r[2]
export const courseLink=code=>'https://cricos.education.gov.au/Course/CourseDetails.aspx?CourseCode='+encodeURIComponent(code)
export const fmt=r=>r[0]+' ｜ '+levelNames[r[3]]+' ｜ '+(r[6]?r[6]+' 周':'时长待核')+' ｜ '+(r[7]||'地点待核')
const aliasesSorted=Object.entries(aliases).flatMap(([id,a])=>a.split('|').map(s=>[s.toLowerCase(),id])).sort((a,b)=>b[0].length-a[0].length)
export function matchPlace(text){
 const lower=text.toLowerCase(),plain=norm(text)
 const exact=/[a-z0-9]/i.test(text)?places.filter(p=>p.terms.includes(plain)):[]
 if(exact.length)return exact.map(p=>p.i)
 const matches=[],locked=[]
 for(const [a,id] of aliasesSorted){
  const at=lower.indexOf(a)
  if(at<0||(/^[a-z]+$/.test(a)&&(/[a-z]/i.test(lower[at-1]||'')||/[a-z]/i.test(lower[at+a.length]||''))))continue
  if((a==='新南'||a==='西澳')&&lower.slice(at).startsWith(a==='新南'?'新南威尔士州':'西澳州'))continue
  if(locked.some(([l,r,t])=>t!==a&&l<=at&&at<r))continue
  locked.push([at,at+a.length,a]);matches.push([at,providers.findIndex(s=>s[0]===id)])
 }
 if(matches.length)return [...new Set(matches.sort((a,b)=>a[0]-b[0]).map(a=>a[1]))].filter(x=>x>=0)
 if(/[a-z]{3}|\d{5}/i.test(text)){
  const found=places.filter(p=>p.terms.some(t=>t.length>=6&&plain.includes(t)))
  if(found.length)return found.map(p=>p.i)
 }
 return []
}
const rules=[...Object.entries(terms).flatMap(([s,k])=>s.split('|').map(word=>[word,k])),...fieldKeys.filter(k=>!fields[k][0].startsWith('其他')).map(k=>[fields[k][0],k])].sort((a,b)=>b[0].length-a[0].length)
export function detectSubject(text){
 const target=text.toLowerCase().replace(/(?<=[\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])/g,'')
 for(const [word,k] of rules){
  if(/^[a-z]+$/i.test(word)?new RegExp('(?:^|[^a-z])'+word+'(?![a-z])','i').test(target):target.includes(word))
   return {key:k,label:k[0]==='*'?word:nameFor(k)}
 }
 return null
}
export function detectLevel(t){
 if(/研究型硕士|研究硕/.test(t))return '研究型硕士'
 if(/授课型硕士/.test(t))return '授课型硕士'
 if(/博士|读博|phd|doctoral/i.test(t))return '博士'
 if(/研究生证书|研究生文凭/.test(t))return '研究生证书或文凭'
 if(/硕士|读研|申研|研究生|master|法硕|mba|llm|(?:^|\W)jd\b/i.test(t))return '硕士'
 if(/本科|学士|bachelor/i.test(t))return '本科'
 if(/中小学|小学$|高中$|中学$/.test(t))return '中小学'
 if(/文凭|diploma|技校|职业教育/i.test(t))return '职业教育与文凭'
 return ''
}
export function detectRegion(t){return Object.keys(regionNames).find(k=>t.includes(regionNames[k])||new RegExp('\\b'+k+'\\b','i').test(t))||''}
const boosts={'0603':'nursing','0701':'teaching','070101':'early childhood','070103':'primary','070105':'secondary','070115':'tesol','090501':'social work','090701':'psychology','0909':'juris doctor|laws','0309':'civil engineering','030701':'mechanical engineering','031301':'electrical engineering','0201':'computer science','02':'information technology','040101':'architecture','0801':'accounting','0811':'finance','1007':'communication|media','061701':'physiotherapy','0613':'public health','0607':'dental|dentistry','0601':'medicine','0605':'pharmacy','0611':'veterinary','091519':'translat|interpret','0919':'economics','081103':'actuarial','089901':'supply chain','100101':'music','110109':'cookery','070301':'curriculum','07':'education|teaching'}
const boostRx=new Map()
function titleMatch(k,s){
 if(!k)return false
 let hint=k.startsWith('*')?k.slice(1):boosts[k]
 if(!hint)return false
 if(!boostRx.has(k))boostRx.set(k,new RegExp(hint,'i'))
 return boostRx.get(k).test(s)
}
export function findRows({ids=[],key='',level='',region='',text='',codes=[]}={}){
 const lv=studyLevels[level],clean=norm(text),keys=ids.length?new Set(ids):null
 const candidate=codes.length?codes.map(row).filter(Boolean):allRows()
 const matches=[]
 for(const r of candidate){
  if(keys&&!keys.has(r[1])||lv&&!lv.includes(r[3])||region&&!r[7].split('/').includes(region))continue
  if(key&&!r[4].startsWith(key)&&!r[5].startsWith(key)&&!titleMatch(key,r[2]))continue
  if(clean&&!r[0].toLowerCase().includes(clean)&&!norm(r[2]).includes(clean))continue
  matches.push(r)
 }
 return matches
}
export function samples(rows,filter,limit=3){
 const score=r=>(titleMatch(filter.key,r[2])?100:0)+(r[4].startsWith(filter.key||'-')?10:0)+(r[3]===8?7:r[3]===7?5:0)-Math.min(r[2].length,90)/10
 const best=new Map()
 for(const r of rows){
  const last=best.get(r[1])
  if(!last||score(last)<score(r))best.set(r[1],r)
 }
 const ranked=[...best.values()].sort((a,b)=>score(b)-score(a))
 const first=filter.ids?.length?filter.ids.map(i=>best.get(i)).filter(Boolean):[]
 const sample=[...new Set([...first,...ranked.slice(0,limit)])]
 if(sample.length<limit)sample.push(...rows.filter(r=>!sample.includes(r)).sort((a,b)=>score(b)-score(a)).slice(0,limit-sample.length))
 return sample.slice(0,limit)
}


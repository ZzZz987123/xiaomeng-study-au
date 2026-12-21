export const defaults={tuition:50000,rent:400,weeks:52,living:1100,other:3500,rate:4.7}
export const caps={tuition:500000,rent:10000,weeks:53,living:50000,other:200000,rate:20}
export const num=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:2})
export function calculate({tuition,rent,weeks,living,other,rate}){
  const parts=[tuition,rent*weeks,living*12,other]
  const total=parts.reduce((n,v)=>n+v,0)
  return {parts,total,cny:total*rate,monthlyRent:rent*52/12}
}
const amount=String.raw`(\d{1,7}(?:\.\d+)?)\s*(万|千|k)?`
function extract(text,re){
  const m=text.match(re)
  if(!m)return
  return Number(m[1])*({万:10000,千:1000,k:1000}[m[2]]||1)
}
export function amounts(raw){
  const q=raw.normalize('NFKC').toLowerCase().replace(/(?<!\d)20[2-3]\d(?!\d)(?!\s*(?:澳元|刀|澳币))/g,' 年份 ').replace(/(?<=\d),(?=\d{3}(?!\d))/g,'').replace(/\s/g,'')
  const after=label=>new RegExp('(?:'+label+')(?:是|为|大概|约|按|算|要|aud|a?\\$|[:=])*'+amount)
  const values={
    tuition:extract(q,after('学费|tuition'))??extract(q,new RegExp('(?<![\\d.])'+amount+'(?:澳元|澳币|刀)(?:一年)?学费'))??extract(q,/(\d+(?:\.\d+)?)(万|千|k)(?:一年)?学费/),
    rent:extract(q,after('周租(?:金)?|每周(?:房租|租金)?|(?:房租|租金)(?:每周|一周)?'))??extract(q,new RegExp(amount+'(?:澳元|澳币|刀)?(?:/周|一周|每周|周租)')),
    living:extract(q,after('(?:每月|月)(?:生活费|日常开支|吃饭交通)|生活费(?:每月|一个月|月)')),
    other:extract(q,after('杂费|其他(?:费用)?|额外支出')),
    rate:extract(q,after('汇率')),weeks:extract(q,/(\d{1,2})周(?!租)/)
  }
  return Object.fromEntries(Object.entries(values).filter(([,v])=>v!==undefined))
}
export function estimate(raw,prior={},course){
  const p=amounts(raw)
  if(/人民币|rmb|cny|￥|月租|(?:房租|租金)\s*\d+\s*(?:一个月|每月|\/月)|每月[^\d]{0,3}(?:房租|租金)|[负-]\s*\d|每学期|一学期|(?:学费|周租)\s*[一二三四五六七八九十两]+|美元|美金|两年总|两年学费|港币|英镑/i.test(raw.replace(/汇率.{0,12}人民币/,'')))return null
  const inputs={weeks:52,...prior,...p}
  if(course?.fee!=null&&inputs.tuition==null)inputs.tuition=course.fee
  if(Object.entries(inputs).some(([k,v])=>!(v>=0&&v<=caps[k])||(['weeks','rate'].includes(k)&&!v)))return null
  const lines=[],missing=[]
  const {tuition,rent,weeks,living,other,rate}=inputs
  function line(number,unit,label){
    if(number==null){missing.push(label);return}
    lines.push(label+' '+num(number)+(unit>1?' × '+unit+' ＝ '+num(number*unit):'')+' 澳元')
  }
  line(tuition,1,'年学费')
  line(rent,weeks,'周租')
  line(living,12,'每月非房租开支')
  line(other,1,'其他费用')
  const {total,cny,monthlyRent}=calculate({tuition:0,rent:0,living:0,other:0,rate:0,...inputs})
  if(!lines.length)return null
  const totalLine='按'+(missing.length?'已知项目小计':'所填项目全年合计')+'约 '+num(total)+' 澳元'+(rate?'，按汇率 '+rate+' 折合 '+num(cny)+' 元人民币':'')+'。'
  if(rent!=null)lines.push('按 52 周平摊，月均房租约 '+num(monthlyRent)+' 澳元。')
  if(missing.length)lines.push('还没计入'+missing.join('、')+'。可继续补充金额，或在预算工具里逐项调整。')
  lines.push('请按实际合同核对租期，并给保险、签证、机票和安置费留够空间。可退押金另备，避免重复计入预付租金。')
  return {inputs,lines,totalLine}
}

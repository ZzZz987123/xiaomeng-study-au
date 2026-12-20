// Short Chinese queries: TF-IDF over characters and adjacent pairs, then nearest labelled example.
export function normalize(s) {
  return s.normalize('NFKC').toLowerCase().replace(/[\s，。？！、,!?]/g,'')
}
function tokens(phrase){
  const s=normalize(phrase), terms=[...s]
  for(let i=1;i<s.length;i++)terms.push(s.slice(i-1,i+1))
  return terms
}
function embed(terms,idf) {
  const counts=new Map()
  for(const t of terms) counts.set(t,(counts.get(t)||0)+1)
  const vector=[...counts].map(([t,f])=>[t,(1+Math.log(f))*idf(t)*(t.length===1?0.48:1)])
  const length=Math.hypot(...vector.map(([,v])=>v))||1
  return new Map(vector.map(([t,v])=>[t,v/length]))
}
export function createIndex(topics){
  const rows=topics.flatMap(t=>t.seeds.map(s=>({label:t.id,text:s,terms:tokens(s)})))
  const freq=new Map()
  for(const row of rows) for(const t of new Set(row.terms))freq.set(t,(freq.get(t)||0)+1)
  const idf=t=>1+Math.log((rows.length+1)/(1+(freq.get(t)||0)))
  const examples=rows.map(r=>({...r,vector:embed(r.terms,idf)}))
  return question=>{
    const s=normalize(question), q=embed(tokens(s),idf), best=new Map()
    for(const {label,text,vector} of examples){
      let score=0
      for(const [term,w] of vector)score+=w*(q.get(term)||0)
      if(s.includes(text)) score=Math.max(score,Math.min(0.96,0.55+0.044*text.length))
      if(score>(best.get(label)?.score??0))best.set(label,{label,score,text})
    }
    return [...best.values()].sort((a,b)=>b.score-a.score)
  }
}

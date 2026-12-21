"""Build a read-only CRICOS snapshot from the Australian Government CSVs.
Use the exact editions named in src/registry-meta.json. Recheck classification and course pages on refresh.
Run python import-registry.py PATH_TO_THE_THREE_CSVS (inst.csv courses.csv cloc.csv).
"""
import base64,collections,csv,gzip,hashlib,json,re,sys
from pathlib import Path
p=Path(sys.argv[1])
def rows(name):
 with (p/(name+'.csv')).open('r',encoding='utf-8-sig',newline='') as f:
  for row in list(csv.reader(f))[1:]:
   if row and row[0]:yield row
def clean(s):return re.sub(r'\s+',' ',s).strip()
def site(s):
 s=clean(s)
 if not s:return ''
 s=re.sub(r'^https?://','',s,flags=re.I)
 return s if re.fullmatch(r'[\w.-]+\.[a-zA-Z]{2,}(?:/[\w%./?&=#:+~-]*)?',s) else ''
def code(s):
 v=s.split(' ')[0]
 return v if v.isdigit() else ''
schools=[[r[0],clean(r[2]),clean(r[1]) if r[1]!=r[2] else '', site(r[5])] for r in rows('inst')]
providers={r[0]:i for i,r in enumerate(schools)}
assert len(providers)==len(schools)
states=collections.defaultdict(set)
for row in rows('cloc'):
 if row[5]:states[row[2]].add(row[5])
courses=[]
levels=[]
extra={}
labels=json.loads(Path('src/fields.json').read_text('utf-8-sig'))
for r in rows('courses'):
 if r[23]!='No' or not r[2]:continue
 if r[12] not in levels:levels.append(r[12])
 for n in [8,11]:
  if code(r[n]) and code(r[n]) not in labels:extra[code(r[n])]=r[n].split(' - ')[-1]
 regFee=r[20].replace('$','').replace(',','')
 courses.append([r[2],providers[r[0]],clean(r[3]),levels.index(r[12]),code(r[8]) or code(r[7]) or code(r[6]),code(r[11]) or code(r[10]) or code(r[9]),int(r[19]),'/'.join(sorted(states[r[2]])),int(float(regFee)) if regFee and float(regFee)>0 and float(regFee).is_integer() else 0])
assert len(set(c[0] for c in courses))==len(courses)
assert all(c[4][:2] in labels for c in courses)
counts=collections.Counter(c[4][:2] for c in courses)
courseData=json.dumps(courses,ensure_ascii=False,separators=(',',':')).encode()
meta={'edition':'2026-12-01','publisher':'Australian Government, Department of Education','license':'CC BY 2.5 Australia','source':'https://data.gov.au/data/dataset/cricos','providers':len(schools),'activeProviders':len(set(c[1] for c in courses)),'courseCount':len(courses),'counts':counts,'levels':levels,'extra':extra,'hashes':{k:hashlib.sha256((p/(k+'.csv')).read_bytes()).hexdigest() for k in ['courses','cloc','inst']}}
Path('src/registry-meta.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf8')
def packed(raw):return json.dumps(base64.b64encode(gzip.compress(raw,compresslevel=8,mtime=0)).decode('ascii'))
Path('src/registry-data.js').write_text('export const schoolData='+packed(json.dumps(schools,ensure_ascii=False,separators=(',',':')).encode())+'\nexport const courseData='+packed(courseData)+'\n',encoding='utf8')
print(len(schools),len(courses), len(courseData),len(packed(courseData)),levels,extra,list(set(c[7] for c in courses if len(c[7])<5)))

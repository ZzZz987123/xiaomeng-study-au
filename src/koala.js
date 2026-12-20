import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// A single orthographic scene, in model space. The camera faces +Z-facing surfaces.
const sphere=new T.SphereGeometry(1,48,32)
const point=(x,y,z)=>new T.Vector3(x,y,z)
const mat=(color,roughness=.75)=>new T.MeshStandardMaterial({color,roughness})
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function mesh(g,geo,material,x,y,z){
  const m=new T.Mesh(geo,material)
  m.position.set(x,y,z)
  g.add(m)
  return m
}
function oval(g,m,x,y,z,w,h,d,rot=0){
  const o=mesh(g,sphere,m,x,y,z)
  o.scale.set(w,h,d)
  o.rotation.z=rot
  return o
}
function tube(g,m,pts,r){
  const p=new T.CatmullRomCurve3(pts.map(p=>point(...p)))
  return mesh(g,new T.TubeGeometry(p,28,r,10,false),m,0,0,0)
}
function makeKoala(scene){
  const body=group(scene,0,-.32,0)
  const fur=mat(0xb3bfd4),velvet=mat(0xe0e6f0),inner=mat(0xffc4bb),rose=mat(0xff989f)
  const blue=mat(0x2361ed),navy=mat(0x172e63),gold=mat(0xffad20),white=mat(0xfffbef)
  const ink=mat(0x19182c,.26),nose=mat(0x29263a,.44)
  const glint=new T.MeshBasicMaterial({color:0xffffff})
  oval(body,blue,0,-.97,0,.84,.94,.57)
  oval(body,navy,0,-.51,.14,.79,.35,.58)
  oval(body,blue,0,-.58,.19,.89,.35,.59)
  // Shoulder bag, hood and drawstrings.
  oval(body,gold,.41,-1.04,-.42,.61,.71,.46,.21)
  for(const side of [-1,1]){
    tube(body,white,[[side*.23,-.66,.68],[side*.23,-.88,.61],[side*.32,-1.1,.59]],.026)
    oval(body,white,side*.32,-1.1,.59,.036,.065,.04)
    oval(body,gold,side*.66,-1.02,.34,.105,.51,.116,side*.23)
  }
  const head=group(body,0,.37,.03)
  const eyes=[]
  for(const s of [-1,1]){
    const ear=group(head,s*.99,.17,-.08)
    ear.rotation.z=-s*.25
    oval(ear,fur,0,0,0,.565,.62,.345)
    oval(ear,velvet,s*.014,0,.128,.482,.535,.285)
    oval(ear,inner,0,-.004,.221,.364,.418,.212)
    oval(ear,velvet,-s*.06,-.26,.335,.216,.112,.065,s*.12)
  }
  const skull=new T.SphereGeometry(1,80,56)
  const pos=skull.attributes.position
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)
    pos.setXYZ(i,pos.getX(i)*(1.132-.12*y),y*.98-.004,pos.getZ(i)*(.868-.101*y))
  }
  skull.computeVertexNormals()
  mesh(head,skull,fur,0,0,0)
  oval(head,white,0,-.408,.68,.504,.368,.208)
  for(const s of [-1,1]){
    const eye=group(head,s*.459,-.11,.816)
    eye.rotation.y=s*.35
    oval(eye,ink,0,0,0,.092,.123,.074)
    oval(eye,glint,-.021,.045,.063,.029,.03,.015)
    eyes.push(eye)
    const cheek=oval(head,rose,s*.69,-.307,.691,.148,.079,.039,-s*.1)
    cheek.rotation.y=s*.59
    tube(head,nose,[[s*.404,.145,.802],[s*.478,.174,.781],[s*.554,.159,.752]],.021)
  }
  oval(head,nose,0,-.174,.868,.221,.245,.176)
  oval(head,mat(0x777587),-.049,-.066,1.016,.055,.024,.013,.19)
  tube(head,nose,[[0,-.372,.914],[0,-.436,.897],[0,-.473,.88]],.015)
  tube(head,nose,[[-.14,-.465,.887],[-.072,-.51,.884],[0,-.476,.896],[.072,-.51,.884],[.14,-.465,.887]],.017)
  const cap=group(head,.012,.817,0)
  cap.rotation.z=-.107
  cap.rotation.x=.24
  oval(cap,navy,0,-.058,0,.765,.212,.68)
  const ring=mesh(cap,new T.CylinderGeometry(.716,.736,.21,64),navy,0,.042,0)
  ring.scale.z=.89
  const top=mesh(cap,new RoundedBoxGeometry(1.61,.104,1.61,4,.044),mat(0x203b7e),0,.177,0)
  top.rotation.y=.785
  oval(cap,gold,0,.242,0,.103,.039,.103)
  const tassel=group(cap)
  tube(tassel,gold,[[0,.24,.01],[-.4,.241,.17],[-.818,.242,.307],[-.906,.113,.361],[-.936,-.246,.53]],.026)
  oval(tassel,gold,-.936,-.256,.533,.068,.082,.068)
  mesh(tassel,new T.CylinderGeometry(.047,.094,.274,24),gold,-.944,-.423,.56).rotation.z=-.09
  const waving=group(body,.93,-.876,.34)
  oval(waving,blue,.055,.23,.03,.262,.48,.256,-.13)
  oval(waving,mat(0x417bfd),.096,.556,.043,.277,.128,.269,-.08)
  oval(waving,fur,.13,.796,.039,.238,.306,.243)
  oval(waving,inner,.13,.78,.259,.12,.115,.03)
  for(let i=-1;i<2;i++)oval(waving,inner,.13+i*.113,.945-Math.abs(i)*.037,.235,.047,.048,.032)
  oval(waving,fur,-.063,.732,.147,.116,.146,.099)
  oval(body,blue,-.802,-.974,0,.264,.5,.266,-.23)
  return {body,head,waving,eyes,tassel}
}
export function mountKoala(container){
  const poster=container.querySelector('img')
  const canvas=container.querySelector('canvas')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let renderer
  function fallback(){
    container.dataset.render='poster'
    canvas.hidden=true
    poster.hidden=false
  }
  try{
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
    if(!gl){fallback();return}
    renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true})
  }catch{fallback();return}
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.22,2.22,1.76,-1.43,.1,30)
  camera.position.set(0,0,9)
  const model=makeKoala(scene)
  scene.add(new T.HemisphereLight(0xffffff,0xffe3ff,1.56))
  function light(color,intensity,x,y,z){
    const l=new T.DirectionalLight(color,intensity); l.position.set(x,y,z);scene.add(l)
  }
  light(0xfff7ef,2.14,-3,5,4)
  light(0xcde4ff,1.13,3,2,2)
  light(0xe0f3ff,2.9,3,4,-3)
  renderer.setPixelRatio(1)
  renderer.setSize(896,644,false)
  let mouseX=0,mouseY=0,active=false,frame=0,last=0,cheer=-6000
  const move=e=>{
    const rect=container.getBoundingClientRect()
    mouseX=Math.max(-1,Math.min(1,(e.clientX-rect.left-rect.width/2)/rect.width))
    mouseY=Math.max(-1,Math.min(1,(e.clientY-rect.top-rect.height/2)/rect.height))
  }
  function draw(now=0){
    const t=now/1000
    const energy=Math.max(0,1-(now-cheer)/1450)
    model.head.rotation.y+=(-.108+mouseX*.265-model.head.rotation.y)*.14
    model.head.rotation.x+=(mouseY*.128-model.head.rotation.x)*.14
    model.head.rotation.z=-.051+.031*Math.sin(t*1.68)+energy*.1
    model.body.position.y=-.286+.028*Math.sin(t*2.1)+energy*Math.abs(Math.sin(7*t))*.17
    model.waving.rotation.z=-.835+(.129+energy*.32)*Math.sin(t*(energy>0?11:3.4))
    model.tassel.rotation.x=.025*Math.cos(t*3.1)
    for(const eye of model.eyes)eye.scale.y=1-.92*Math.pow(Math.max(0,Math.sin(t*1.61-1.9)),115)
    renderer.render(scene,camera)
  }
  function tick(now){
    if(!active||document.hidden||reduced.matches)return
    if(now-last>=40){draw(now);last=now}
    frame=requestAnimationFrame(tick)
  }
  function sync(){cancelAnimationFrame(frame);if(active&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(tick);else draw(0)}
  function cheerUp(){cheer=performance.now();if(reduced.matches)draw(0)}
  container.addEventListener('click',cheerUp)
  document.addEventListener('pointermove',move,{passive:true})
  document.addEventListener('visibilitychange',sync)
  reduced.addEventListener('change',sync)
  const observer=new IntersectionObserver(entries=>{active=entries[0].isIntersecting;sync()})
  observer.observe(container)
  canvas.addEventListener('webglcontextlost',()=>{active=false;observer.disconnect();cancelAnimationFrame(frame);fallback()})
  draw(0);poster.hidden=true;canvas.hidden=false
  container.dataset.render='three'
}

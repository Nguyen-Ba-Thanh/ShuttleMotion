import {clamp,court,netHeight,step,type Vec} from '../sim/court'
import {planned} from '../sim/shots'
import {presets,type Kind,type Plan} from '../coach/technique'

const get=(id:string)=>document.getElementById(id)!
const input=(id:string)=>get(id) as HTMLInputElement
const fmt=(v:number)=>v.toFixed(2).replace('.',',')
const sample:Record<Kind,Vec>={
 lift:{x:.36,y:.68,z:2.4},block:{x:.37,y:.95,z:2.2},drive:{x:.38,y:1.55,z:3.2},
 clear:{x:.36,y:2.55,z:5.45},drop:{x:.33,y:2.4,z:4.1},smash:{x:.4,y:2.65,z:3.4}
}
export function flightEditor(kind:()=>Kind,dirty:()=>void){
 const knobs=['skillX','skillDepth','skillLoft','skillSpeed'].map(input)
 const [side,deep,height,speed]=knobs
 const map=document.querySelector<SVGSVGElement>('#flightMap')!
 let playable=false
 const plan=():Plan=>({x:+side.value,depth:+deep.value,loft:+height.value,speed:+speed.value})
 function display(){
  const p=plan(),ball=sample[kind()]
  const {path}=planned(ball,p),points=path.points
  const end=points.at(-1)!
  const i=points.findIndex(v=>v.z<=0)
  const a=points[i-1],b=points[i]
  const r=i>0?a.z/(a.z-b.z):0
  const crossing=i>0?a.x+(b.x-a.x)*r:ball.x
  const above=i>0?a.y+(b.y-a.y)*r-netHeight(crossing):0
  const peak=Math.max(...points.map(q=>q.y))
  const tx=100+77*p.x/court.halfWidth,ty=210-200*p.depth/court.halfLength
  const values=[p.x===0?'Giữa':(p.x<0?'Trái ':'Phải ')+fmt(Math.abs(p.x))+' m',fmt(p.depth)+' m',p.loft+'%',p.speed+'%']
  knobs.forEach((k,j)=>{get(k.id+'Value').textContent=values[j];k.setAttribute('aria-valuetext',values[j])})
  get('planPoint').setAttribute('transform','translate('+tx+' '+ty+')')
  get('planLine').setAttribute('d','M'+(100+77*crossing/court.halfWidth)+' 210 L'+tx+' '+ty)
  const x=(v:Vec)=>142-20*v.z,y=(v:Vec)=>153-v.y*18
  get('sideLine').setAttribute('d',points.filter((_,k)=>k%3===0||k===points.length-1)
   .map((v,k)=>(k?'L':'M')+x(v).toFixed(1)+' '+y(v).toFixed(1)).join(' '))
  for(const [id,v] of [['sideStart',ball],['sideEnd',end]] as const){
   get(id).setAttribute('cx',String(x(v)));get(id).setAttribute('cy',String(y(v)))
  }
  playable=path.end==='in'
  get('flightReadout').textContent='Đỉnh '+fmt(peak)+' m · '+fmt((points.length-1)*step)+' s'
  get('flightNote').textContent=playable?'Ví dụ đón ở '+fmt(ball.y)+' m, qua lưới '+Math.round(100*above)+' cm. Game điều chỉnh độ bổng theo vị trí chạm.':'Chưa qua lưới. Tăng độ bổng hoặc chọn điểm rơi sâu hơn.'
 }
 function fill(values:Plan){
  side.value=String(values.x);deep.value=String(values.depth)
  height.value=String(values.loft);speed.value=String(values.speed)
  display()
 }
 for(const k of knobs)k.oninput=()=>{display();dirty()}
 get('defaultFlight').onclick=()=>{fill(presets[kind()]);dirty()}
 function setPoint(e:PointerEvent){
  const matrix=map.getScreenCTM()
  if(!matrix)return
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
  side.value=String(clamp((pt.x-100)/77*court.halfWidth,-2.35,2.35))
  deep.value=String(clamp((210-pt.y)/200*court.halfLength,.5,6.45))
  display();dirty()
 }
 map.onpointerdown=e=>{if(e.button===0){map.setPointerCapture(e.pointerId);setPoint(e)}}
 map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))setPoint(e)}
 return {plan,fill,playable:()=>playable}
}

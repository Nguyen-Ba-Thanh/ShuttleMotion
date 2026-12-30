import {replay} from '../dataset/recording'
import {strokes,type Shot} from '../sim/drill'
import {analyse,observe,distance,type Review,type Sample,type XY} from './analysis'

const format='sm-review-1'
const pack=(p?:XY)=>p?[p.x,p.y].map(v=>Math.round(v*100)):null
export function share(r:Review){
 if(!r.metrics||!r.trace.length)throw Error('Thiếu mẫu')
 const rows=r.trace.map(({t,pose:p})=>[t,...[p.arm,p.other,p.elbow,p.wrist,p.free,p.balance,p.hip].map(pack)])
 return JSON.stringify({format,shot:r.shot,rows,...(r.soft?{soft:true}:{})})
}
function unpack(v:unknown){
 if(!Array.isArray(v)||v.length!==2||v.some(x=>!Number.isInteger(x)||Math.abs(x)>600))throw Error('Tọa độ')
 return {x:v[0]/100,y:v[1]/100}
}
function parse(row:unknown):Sample{
 if(!Array.isArray(row)||row.length!==8||!Number.isInteger(row[0])||Math.abs(row[0])>380)throw Error('Mẫu')
 const [ms,a,b,e,w,f,g,h]=row
 const arm=unpack(a),other=unpack(b),elbow=unpack(e),wrist=unpack(w)
 if(Math.abs(distance(arm,other)-1)>.04||distance(arm,elbow)>1.9||distance(elbow,wrist)>1.9)throw Error('Tỉ lệ')
 return {ms,confidence:1,scale:1,pose:{arm,other,elbow,wrist,
  free:f===null?undefined:unpack(f),balance:g===null?undefined:unpack(g),hip:h===null?undefined:unpack(h)}}
}
export function loadReview(text:string,shot:Shot,at?:number):Review{
 if(text.length>8*1024*1024)throw Error('Dung lượng')
 if(text.trimStart().startsWith('{')){
  const data=JSON.parse(text)
  if(data.format===format){
   if(!strokes.includes(data.shot)||!Array.isArray(data.rows)||data.rows.length<7||data.rows.length>180)throw Error('Tệp')
   return analyse(data.shot,0,data.rows.map(parse),data.soft===true)
  }
 }
 const frames:Sample[]=[]
 let hand:string|undefined
 replay(text,f=>{
  if(!['right','left'].includes(f.handedness)||hand&&hand!==f.handedness||f.landmarks.length<17)throw Error('Tư thế')
  hand=f.handedness
  frames.push(observe(f))
 })
 if(frames.length<7)throw Error('Quá ít mẫu')
 // A manual mark is preferable. The automatic candidate is the fastest wrist
 // interval with at least 200ms of context on each side.
 let anchor=frames[Math.floor(frames.length/2)].ms,best=0
 for(let i=1;i<frames.length;i++){
  const a=frames[i-1],b=frames[i]
  if(a.pose&&b.pose&&b.ms>=frames[0].ms+200&&b.ms<=frames.at(-1)!.ms-200&&b.ms>a.ms){
   const speed=distance(a.pose.wrist,b.pose.wrist)/(b.ms-a.ms)
   if(speed>best){best=speed;anchor=b.ms}
  }
 }
 return analyse(shot,at??anchor,frames)
}

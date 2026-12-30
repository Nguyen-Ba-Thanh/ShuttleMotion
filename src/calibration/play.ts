import type {PoseFrame,Point3,RacketPoint} from '../vision/types'
import {clamp} from '../sim/court'

export const seen=(p?:Point3)=>!!p&&p.visibility>=.55&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
 p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1

// The rest of the game consumes front-facing camera coordinates. Keep anatomical indices.
export function orient(frame:PoseFrame,back:boolean):PoseFrame{
 if(!back)return frame
 const flip=(p:RacketPoint)=>({...p,x:1-p.x})
 const r=frame.racket,s=r?.points
 return {...frame,landmarks:frame.landmarks.map(p=>({...p,x:1-p.x,z:-p.z})),
  worldLandmarks:frame.worldLandmarks?.map(p=>({...p,x:-p.x,z:-p.z})),
  racket:r&&{...r,x:1-r.x-r.w,points:s&&{butt:flip(s.butt),throat:flip(s.throat),tip:flip(s.tip),
   ...(s.rimA&&s.rimB?{rimA:flip(s.rimB),rimB:flip(s.rimA)}:{})}}}
}

// A virtual forearm extension. Never store it as a YOLO observation.
export function stick(f:PoseFrame){
 const i=f.handedness==='right'?16:15
 const wrist=f.landmarks[i],elbow=f.landmarks[i-2],finger=f.landmarks[i+4]
 if(!seen(wrist)||!seen(elbow))return
 const x=(wrist.x-elbow.x)*f.width,y=(wrist.y-elbow.y)*f.height
 const length=Math.hypot(x,y)
 if(length<6)return
 let dx=x/length,dy=y/length
 if(seen(finger)){
  const fx=(finger.x-wrist.x)*f.width,fy=(finger.y-wrist.y)*f.height
  const size=Math.hypot(fx,fy)
  if(size>3&&size<length*.7&&fx*dx+fy*dy>0){
   dx=.68*dx+.32*fx/size;dy=.68*dy+.32*fy/size
  }
 }
 const reach=Math.min(.36*f.height,1.72*length)
 return {wrist,tip:{x:wrist.x+reach*dx/f.width,y:wrist.y+reach*dy/f.height}}
}

export class CourtControl{
 back=false
 x=0
 private transition?:number
 private home?:{center:number;span:number}
 private last=-Infinity
 private since=0
 reset(){
  this.home=undefined;this.x=0;this.last=-Infinity;this.transition=undefined
 }
 read(raw:PoseFrame,facing:string,gain:number,freeze:boolean,upperOnly=false){
  const l=raw.landmarks,t=raw.captureMs
  if(!seen(l[11])||!seen(l[12])||t<=this.last)return
  const dx=l[12].x-l[11].x
  const hips=seen(l[23])&&seen(l[24])
  // A full body at the far end may span only 30–40 pixels across the shoulders.
  // Require enough actual pixels and corroboration from the pelvis for small spans.
  const minSpan=Math.max(18/raw.width,hips?.026:.042)
  const confident=Math.abs(dx)>=minSpan&&(!hips||Math.sign(l[24].x-l[23].x)===Math.sign(dx))
  const back=facing==='auto'?(confident?dx>0:this.back):facing==='back'
  if(back!==this.back){
   if(this.home&&facing==='auto'){
    this.transition??=t
    if(t-this.transition<340)return
   }
   this.reset();this.back=back
  }
  this.transition=undefined
  const frame=orient(raw,back)
  const p=frame.landmarks
  const center=1-(p[11].x+p[12].x)*.5
  const full=!upperOnly&&hips&&[29,30,31,32].every(i=>seen(p[i]))
  if(!this.home){
   if(Math.abs(dx)<minSpan||center<.12||center>.88||facing==='auto'&&!confident)return
   this.since=t
   this.home={center,span:Math.abs(dx)}
  }
  const dt=t-this.last
  this.last=t
  const avg=(i:number,j:number)=>1-(p[i].x+p[j].x)*.5
  // Weight the planted stance and pelvis. Shoulders alone still control a close camera.
  const offset=full?.44*avg(23,24)+.32*center+.12*(avg(29,30)+avg(31,32)):center
  const relative=(offset-this.home.center)/this.home.span
  const dead=.042
  const demand=clamp(Math.sign(relative)*Math.max(0,Math.abs(relative)-dead)*gain/(full?.65:.41),-1.48,1.48)
  if(!freeze){
   const alpha=1-Math.exp(-Math.min(dt,130)/58)
   this.x+=(demand-this.x)*alpha
   if(Math.abs(this.x)<.015)this.x=0
  }
  const settled=t-this.since>=180&&dt<300
  if(dt>350)this.since=t
  const inside=center>.06&&center<.94&&(!full||[29,30,31,32].every(i=>p[i].x>.018&&p[i].x<.982))
  return {frame,full,inside,settled,x:this.x}
 }
}

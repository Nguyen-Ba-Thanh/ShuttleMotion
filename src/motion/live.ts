import {Matrix4,Quaternion,Vector3 as V} from 'three'
import type {PoseFrame} from '../vision/types'
import {clamp} from '../sim/court'

const ease=(x:number)=>{const u=clamp(x,0,1);return u*u*(3-2*u)}
export const contactBlend=(phase:number)=>ease(1-(Math.abs(phase)-.045)/(phase<0?.145:.21))
const alpha=(dt:number,hz:number)=>1/(1+1/(2*Math.PI*dt*hz))

// One Euro filter in hip-relative metres. Fast swings need a higher cutoff than a held pose.
class Joint{
 value=new V()
 private last=new V()
 private rate=new V()
 time=-Infinity
 update(raw:V,now:number){
  const dt=(now-this.time)/1000
  if(dt>.22){this.value.copy(raw);this.rate.set(0,0,0)}
  else if(dt>0){
   this.rate.lerp(raw.clone().sub(this.last).divideScalar(dt),alpha(dt,4))
   this.value.lerp(raw,alpha(dt,2.4+Math.min(27,this.rate.length()*5)))
  }
  this.time=now
  this.last.copy(raw)
 }
}
function orientation(right:V,up:V){
 const z=right.clone().cross(up).normalize()
 const x=up.clone().cross(z).normalize()
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,up.clone().normalize(),z)).normalize()
}
type Side={
 arm:number;leg:number;elbow:V;wrist:V;hip:V;knee:V;ankle:V;toe:V;shaft:V
}
export type LivePose={
 left:Side;right:Side;torso:Quaternion;head:Quaternion;height:number;weight:number;x:number;hand:number
}

export class LiveTracker{
 private joints=Array.from({length:33},()=>new Joint())
 private last=-Infinity
 private since=0
 private pose?:LivePose
 reset(){this.last=-Infinity;this.pose=undefined;for(const j of this.joints)j.time=-Infinity}
 push(frame:PoseFrame){
  const {worldLandmarks:raw,captureMs:now}=frame
  if(!raw||raw.length!==33||!Number.isFinite(now)||now<=this.last)return
  const valid=(i:number)=>{
   const p=raw[i]
   return p&&p.visibility>=.42&&[p.x,p.y,p.z].every(n=>Number.isFinite(n)&&Math.abs(n)<2.5)
  }
  if(![11,12].every(valid))return
  const hips=valid(23)&&valid(24)
  const at=(i:number)=>new V(-raw[i].x,-raw[i].y,raw[i].z)
  const shoulders=at(11).lerp(at(12),.5)
  const center=hips?at(23).lerp(at(24),.5):shoulders.clone().add(new V(0,-.5,0))
  const length=shoulders.distanceTo(center)
  if(length<.19||length>.9)return
  if(now-this.last>410){this.reset();this.since=now}
  const delta=(now-this.last)/1000
  this.last=now
  for(let i=0;i<33;i++)if(valid(i))this.joints[i].update(at(i).sub(center),now)
  const diff=(a:number,b:number)=>this.joints[a].value.clone().sub(this.joints[b].value)
  const confidence=(...ids:number[])=>Math.min(...ids.map(i=>ease((250-(now-this.joints[i].time))/165)))
  const vertical=hips?diff(11,23).add(diff(12,24)):new V(0,1,0)
  const torso=orientation(diff(12,11),vertical)
  const head=confidence(7,8,0)?orientation(diff(8,7),diff(7,11).add(diff(8,12))):torso.clone()
  const build=(n:number):Side=>{
   const elbow=diff(13+n,11+n).setLength(.34)
   const lower=diff(15+n,13+n).setLength(.34)
   const wrist=elbow.clone().add(lower)
   const hip=diff(24,23).setLength(n?.095:-.095)
   const knee=diff(25+n,23+n).setLength(.455).add(hip)
   const ankle=diff(27+n,25+n).setLength(.455).add(knee)
   const toe=diff(31+n,29+n).normalize()
   const shaft=lower.clone().normalize()
   if(confidence(19+n,15+n))shaft.addScaledVector(diff(19+n,15+n).normalize(),.35)
   const points=frame.racket?.points
   if(points&&n===(frame.handedness==='right'?1:0)){
    // The camera measures only screen direction. Keep the depth estimate from the arm.
    const dx=(points.butt.x-points.tip.x)*frame.width,dy=(points.butt.y-points.tip.y)*frame.height
    const length=Math.hypot(dx,dy)
    if(length>1&&Number.isFinite(length)){
     const target=new V(dx/length,dy/length,shaft.z)
     shaft.normalize().lerp(target.normalize(),.8)
    }
   }
   return {elbow,wrist,hip,knee,ankle,toe,shaft:shaft.normalize(),
    arm:confidence(13+n,15+n),leg:hips?confidence(25+n,27+n):0}
  }
  const left=build(0),right=build(1)
  const support=[left,right].filter(s=>s.leg>.25)
  const height=support.length?clamp(.09-Math.min(...support.map(s=>s.ankle.y)),.38,1.08):.87
  const i=hips?23:11
  const centerX=(frame.landmarks[i]?.x+frame.landmarks[i+1]?.x)/2
  const x=Number.isFinite(centerX)?clamp((.5-centerX)*3,-.85,.85):0
  const previous=this.pose
  const blend=1-Math.exp(-delta*23)
  if(previous){
   torso.slerp(previous.torso,1-blend)
   head.slerp(previous.head,1-blend)
  }
  this.pose={left,right,torso,head,height,weight:1,x:previous?previous.x+(x-previous.x)*blend:x,hand:frame.handedness==='right'?1:-1}
 }
 read(now:number):LivePose|undefined{
  if(!this.pose||now-this.last>=410)return
  return {...this.pose,weight:ease((now-this.since)/95)*ease((410-(now-this.last))/225)}
 }
}

// Anchor in court coordinates, release on lift or deliberate displacement.
export class FootPlant{
 private anchor?:V
 reset(){this.anchor=undefined}
 solve(local:V,root:V,grounded:boolean){
  const world=local.clone().add(root)
  if(!grounded||local.y>.145){this.reset();return local}
  if(!this.anchor||world.distanceTo(this.anchor)>.13)this.anchor=world.clone()
  if(local.y<.119)this.anchor.y=.09
  return local.lerp(this.anchor.clone().sub(root),ease((.145-local.y)/.04)*ease((.13-world.distanceTo(this.anchor))/.06))
 }
}

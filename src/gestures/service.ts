import {seen} from '../calibration/play'
import {clamp} from '../sim/court'
import type {PoseFrame} from '../vision/types'

// Auxiliary pose cue only, fitted by scripts/train-service.py on FineBadminton-20K.
// A single image cannot distinguish the release from a held shuttle.
export function presentation(f:PoseFrame){
 const p=f.landmarks,i=f.handedness==='right'?16:15
 const [l,r,a,b]=[p[11],p[12],p[i],p[31-i]]
 if(![l,r,a,b].every(seen))return
 const scale=Math.max(.055,Math.abs(l.x-r.x)),sy=(l.y+r.y)/2,cx=(l.x+r.x)/2
 const local=(q:typeof a)=>({x:(cx-q.x)/scale,y:(q.y-sy)*f.height/(scale*f.width)})
 const hand=local(a),free=local(b)
 const x=Math.abs(hand.x-free.x),y=Math.abs(hand.y-free.y)
 const features=[x,y,Math.abs(hand.x+free.x)/2,(hand.y+free.y)/2,Math.min(hand.y,free.y)]
 const weights=[-1.22159,-.70476,-.2708,-.32084,.03155]
 const logit=features.reduce((v,k,i)=>v+weights[i]*clamp(k,-3,3),1.49956)
 return {hand,free,distance:Math.hypot(x,y),logit}
}
export type Presentation=NonNullable<ReturnType<typeof presentation>>
export class ServiceGesture{
 private anchor?:Presentation
 private since=0
 private last=-Infinity
 private fired=false
 phase:'raise'|'hold'|'strike'|'sent'='raise'
 read(f:PoseFrame){
  const t=f.captureMs,p=presentation(f)
  if(t<=this.last)return false
  if(t-this.last>240||!p){this.anchor=undefined;this.phase='raise'}
  this.last=t
  if(!p||this.fired)return false
  const {hand,free,distance,logit}=p
  const ready=free.y>-.17&&free.y<1.12&&hand.y>-.18&&hand.y<1.4&&
    Math.abs(free.x)<.9&&distance>.22&&distance<1.65&&logit>-.95
  if(!this.anchor){
   if(ready){this.anchor=p;this.since=t;this.phase='hold'}
   return false
  }
  const a=this.anchor
  const dx=hand.x-a.hand.x,dy=hand.y-a.hand.y
  const travel=Math.hypot(dx,dy)
  const closing=Math.hypot(hand.x-a.free.x,hand.y-a.free.y)
  if(this.phase==='hold'){
   if(!ready||travel>.21){this.anchor=undefined;this.phase='raise';return false}
   if(t-this.since>=(a.logit>0?90:155)){this.phase='strike';this.anchor=p;this.since=t}
   return false
  }
  if(t-this.since>3400||hand.y<-.28||travel>1.7){this.anchor=undefined;this.phase='raise';return false}
  const release=Math.hypot(free.x-a.free.x,free.y-a.free.y)>.105
  if(travel>.19&&closing<a.distance-.13&&closing<.91&&hand.y>-.08&&
      (release||closing<.48||!!f.racket?.points&&closing<.66)){
   this.fired=true;this.phase='sent';return true
  }
  return false
 }
}

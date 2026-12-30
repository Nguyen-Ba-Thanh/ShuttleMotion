import type {PoseFrame} from '../vision/types'
import type {GestureEvent} from './recognizer'
import {seen,stick} from '../calibration/play'
import {ServiceGesture} from './service'

type Stroke={time:number;x:number;y:number;tipX:number;tipY:number;measured:boolean;observed?:number}
type Kind=GestureEvent['kind']
export type Incoming={z:number;high:boolean;jumping:boolean}
export function overhead(dx:number,dy:number,speed:number,context?:Incoming){
 const brush=Math.abs(dx)>Math.max(.28,Math.abs(dy)*1.28)
 if(brush&&speed<3.7)return 'drop'
 if(context?.jumping&&dy>.1)return 'smash'
 if(brush&&speed<4.7||speed<2.65&&dy>.18)return 'drop'
 if(dy>.19&&speed>=4.75)return 'smash'
 if(context?.high&&context.z>4.8&&speed<4.75)return 'clear'
 if(context?.high&&context.z>=2.4&&context.z<4.8&&dy>.18&&speed>=3)return 'smash'
 return dy>.24&&speed>=3.75?'smash':'clear'
}

class Takeoff {
 private base?:{time:number;y:number;left?:number;right?:number;span:number}
 private previous?:{time:number;y:number}
 private dip=-Infinity
 private peak=0
 private last=-Infinity
 private landed=true
 read(f:PoseFrame,lowImpact:boolean){
  const p=f.landmarks,t=f.captureMs
  const y=(p[11].y+p[12].y)/2
  const span=Math.max(.07,Math.abs(p[11].x-p[12].x)*f.width/f.height)
  const feet=seen(p[29])&&seen(p[30])
  const previous=this.previous
  this.previous={time:t,y}
  if(!previous||t-previous.time>280||!this.base){
   this.base={time:t,y,span,left:feet?p[29].y:undefined,right:feet?p[30].y:undefined}
   this.dip=-Infinity;this.peak=0;this.landed=true
   return false
  }
  const n=this.base,delta=t-previous.time
  const rise=(n.y-y)/n.span,speed=(previous.y-y)/n.span*1000/Math.max(1,delta)
  if(feet&&n.left===undefined){n.left=p[29].y;n.right=p[30].y}
  const lift=feet&&n.left!==undefined&&n.right!==undefined?Math.min(n.left-p[29].y,n.right-p[30].y)/n.span:0
  if(t-this.dip>820)this.peak=0
  if(rise<-.145&&this.landed){
   if(!this.peak)this.dip=t
   this.peak=Math.max(this.peak,-rise)
  }
  const rebound=lowImpact&&t-this.dip>=55&&t-this.dip<820&&this.peak>.145&&rise>-.07&&speed>.55
  const flight=rise>.105&&lift>.085&&speed>.35
  if(t-n.time>=145&&this.landed&&t-this.last>670&&(flight||rebound)){
   this.last=t;this.landed=false;this.peak=0;this.dip=-Infinity
   return true
  }
  if(Math.abs(rise)<.105&&Math.abs(lift)<.1&&t-this.last>380)this.landed=true
  if(this.landed&&!this.peak&&Math.abs(rise)<.14){
   const a=1-Math.exp(-delta/850)
   n.y+=(y-n.y)*a;n.span+=(span-n.span)*a
   if(feet&&n.left!==undefined&&n.right!==undefined){
    n.left+=(p[29].y-n.left)*a;n.right+=(p[30].y-n.right)*a
   }
  }
  return false
 }
}

// Practice cues use the moving shoulder midpoint as origin, so a sidestep alone is quiet.
export class CameraPlay{
 service=new ServiceGesture()
 private wasServing=false
 private takeoff=new Takeoff()
 private centers:{t:number;x:number}[]=[]
 private path:Stroke[]=[]
 private last=-Infinity
 private striking=-Infinity
 private evidence=-Infinity
 private scale=0
 update(f:PoseFrame,settings:{lowImpact:boolean;equipment:boolean;serving:boolean;preset?:'smash'|'clear'|'drop';incoming?:Incoming}){
  const p=f.landmarks,t=f.captureMs,hand=f.handedness==='right'?16:15
  const events:GestureEvent[]=[]
  const emit=(kind:Kind,direction:-1|0|1,quality:number,power?:number,racketSpeed?:number)=>events.push(Object.freeze({
   kind,direction,quality,power,racketSpeed,id:f.seq+':'+kind,captureMs:t,handedness:f.handedness,phase:'contact',
   source:settings.equipment&&kind!=='jump'?'equipment':'body'
  }))
  if(!seen(p[11])||!seen(p[12])||t<=this.last)return events
  if(t-this.last>240){this.path=[];this.scale=0;this.evidence=-Infinity}
  this.last=t
  if(this.wasServing!==settings.serving){
   this.wasServing=settings.serving;this.service=new ServiceGesture();this.path=[];this.centers=[];this.takeoff=new Takeoff()
  }
  if(f.racket)this.evidence=t
  if(settings.serving){
   if((!settings.equipment||t-this.evidence<225)&&this.service.read(f)){
    emit('serve',0,.8);this.striking=t
   }
   return events
  }
  const center=(p[11].x+p[12].x)/2
  this.centers=this.centers.filter(a=>t-a.t<=190)
  const previous=this.centers[0]
  this.centers.push({x:center,t})
  if(this.takeoff.read(f,settings.lowImpact)){
   // The normalized front view is mirrored. Use torso motion before the
   // feet leave the floor, never project airborne heels through the floor.
   const shift=previous&&t-previous.t>=55?(previous.x-center)/Math.max(.07,Math.abs(p[11].x-p[12].x)):0
   emit('jump',Math.abs(shift)<.17?0:shift<0?-1:1,.8)
  }
  const wrist=p[hand]
  if(!seen(wrist)){this.path=[];return events}
  const span=Math.max(.055,Math.abs(p[11].x-p[12].x))
  this.scale=this.scale?this.scale*.87+span*.13:span
  const cx=(p[11].x+p[12].x)/2,sy=(p[11].y+p[12].y)/2
  const point=(v:{x:number;y:number})=>({x:(cx-v.x)/this.scale,y:(v.y-sy)*f.height/(this.scale*f.width)})
  const {x,y}=point(wrist)
  const tip=point(f.racket?.points?.tip??stick(f)?.tip??wrist)
  this.path=this.path.filter(a=>t-a.time<=245)
  const start=this.path.find(a=>t-a.time>=58)
  const measured=!!f.racket?.points
  // A worker result may span several pose frames. Only use distinct,
  // fresh detections for velocity. Units are shoulder spans per second.
  const at=f.racket?.observedAt??t
  const observed=measured&&t-at<=130&&t>=at&&f.racket!.points!.tip.confidence>=.45&&
    !this.path.some(a=>a.observed===at)?at:undefined
  this.path.push({x,y,tipX:tip.x,tipY:tip.y,time:t,measured,observed})
  if(!start||t-this.striking<355||settings.equipment&&t-this.evidence>225)return events
  const dx=x-start.x,dy=y-start.y,travel=Math.hypot(dx,dy)
  const wristSpeed=travel*1000/(t-start.time)
  if(travel<.31||wristSpeed<1.65||wristSpeed>17)return events
  const lastTip=this.path.filter(a=>a.observed!==undefined&&t-a.observed<=130).at(-1)
  const firstTip=lastTip&&this.path.find(a=>a.observed!==undefined&&lastTip.observed!-a.observed>=52&&lastTip.observed!-a.observed<=245)
  let racketSpeed:number|undefined
  if(firstTip&&lastTip){
   const distance=Math.hypot(lastTip.tipX-firstTip.tipX,lastTip.tipY-firstTip.tipY)
   const value=distance*1000/(lastTip.observed!-firstTip.observed!)
   if(value>=.55&&value<=22)racketSpeed=value
  }
  const speed=racketSpeed===undefined?wristSpeed:.42*wristSpeed+.58*racketSpeed/1.55
  const power=1+.10*Math.tanh((speed-4.25)/2.5)
  let kind:Kind
  if(settings.incoming?.high&&dy<-.16&&y<.38)return events
  if(start.y<-.14&&(dy>.17||Math.abs(dx)>.28))kind=settings.preset??overhead(dx,dy,speed,settings.incoming)
  else if(settings.incoming?.jumping&&start.y<.25&&dy>.16)kind='smash'
  else if(dy<-.28&&Math.abs(dy)>Math.abs(dx))kind=start.y>.52?'lift':'clear'
  else if(Math.abs(dx)>.28)kind='drive'
  else if(dy>.36&&start.y<.1)kind='drop'
  else return events
  const steer=measured&&start.measured?dx*.55+(tip.x-start.tipX)*.45:dx
  emit(kind,Math.abs(steer)<.23?0:steer>0?1:-1,Math.min(.96,.45+travel*.45),power,racketSpeed)
  this.striking=t
  this.path=[]
  return events
 }
}

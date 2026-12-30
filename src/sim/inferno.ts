import {clamp,court,step,type Vec} from './court'
import type {Drill,Shot} from './drill'

export const inferno={name:'Địa ngục',reaction:.055,speed:6.05,acceleration:33,seconds:.90}
type Plan={x:number;z:number;height:number;at:number;jump:boolean}

// The forecast is in the hitter's coordinates. Read it once per incoming shot,
// using running distance and a separate lead time for jump takeoff.
export function intercept(g:Drill,points:Vec[],attack:boolean){
 let best=-Infinity
 let plan:Plan={...g.cue,height:1.4,at:g.time+(points.length-1)*step,jump:false}
 const {speed,acceleration,reaction}=inferno
 for(let i=1;i<points.length;i+=2){
  const p=points[i],t=i*step
  if(p.z>-.12||p.y<.24||p.y>3.18)continue
  const jump=attack&&p.y>=2.92&&points[i-1].y>p.y
  if(!jump&&p.y>2.72)continue
  const x=clamp(-p.x-.38*g.hand,-court.halfWidth+.05,court.halfWidth-.05)
  const z=clamp(-p.z+(p.y>2.12?.4:.78),1,6.17)
  const time=t-reaction-(jump?g.airTime*.48:0)
  if(time<=0)continue
  const sprint=Math.min(time,speed/acceleration)
  const range=.5*acceleration*sprint*sprint+speed*(time-sprint)
  const gap=Math.hypot(x-g.player.x,z-g.player.z)-range
  if(gap>(jump?.28:.92))continue
  const value=p.y*.86-t*.74-Math.max(0,gap+.25)*1.55-(jump?0:.08)
  if(value>best){best=value;plan={x,z,height:p.y,at:g.time+t,jump}}
 }
 return plan
}

// Observe the opponent at commitment, never their input or future target.
export function counter(plan:Plan,opponent:Vec,previous:number,roll:number):{shot:Shot;side:number;depth:number}{
 const side=Math.abs(opponent.x)>.44?Math.sign(opponent.x):previous&&roll<.74?-previous:roll<.5?-1:1
 const high=plan.height>=2.15
 const deep=opponent.z>4.45
 let shot:Shot
 if(deep&&roll<.81||opponent.z>3.1&&roll<.19)shot='drop'
 else if(high)shot='smash'
 else if(plan.height<1.12)shot=opponent.z<2.95?'lift':'drop'
 else shot='drive'
 return {shot,side,depth:opponent.z<3?6.26:5.48}
}

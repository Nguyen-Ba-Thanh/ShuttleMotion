import {Flight,solve,clamp,netHeight,type Vec} from './court'
import {baseOf,type Plan} from '../coach/technique'
import type {Swing} from './drill'
import {forecast} from './forecast'

// Choose the shape before pacing it. Scaling v by k and g by k² preserves
// the arc under quadratic drag, including for camera swings of different power.
export function outgoing(ball:Vec,swing:Swing,x:number,depth:number,seconds:number,gear=1){
 if(swing.custom&&baseOf(swing.custom.kind)===swing.shot)return planned(ball,swing.custom)
 const smash=swing.shot==='smash',drop=swing.shot==='drop'
 const side=Math.abs(swing.lane)>.18?Math.sign(swing.lane):ball.x<0?1:-1
 const power=Number.isFinite(swing.power)?clamp(swing.power!,.90,1.10):1
 let tempo=swing.shot==='serve'?1:power*clamp(gear,.90,1.10)
 if(smash){
  if(Math.abs(swing.lane)<.12)x=ball.x<0?1.72:-1.72
  depth=clamp(4.55-(ball.y-2.6)*.94+Math.max(0,ball.z-4)*.42,3.35,5.25)
  seconds=.635
  tempo*=.82
 }else if(drop){
  const cut=swing.skill==='cut'
  const low=swing.touch!==undefined||ball.y<2.03
  if(cut)x=side*2.12
  // Solve height at the actual crossing, then pace the arc. Very close
  // overhead contacts require a shorter landing for a steep descent.
  if(low){
   depth=clamp(.28+.15*ball.z,.39,1.11)
   if(cut)depth*=.94
  }else{
   depth=cut?clamp(.46+.135*ball.z,.50,1.21):clamp(.56+.15*ball.z,.57,1.38)
   depth=Math.min(depth,Math.max(.12,ball.z*1.39/(ball.y-1.39)))
  }
  const rate=low?1.16:clamp(.93+.065*ball.z,1,1.29)
  return overTape(ball,{x,y:0,z:-depth},tempo*rate*(cut?1.04:1),low?.073:cut?.035:.044)
 }else if(swing.id!=='reflex'&&(swing.shot==='lift'||swing.shot==='clear')){
  // Defensive lift and overhead clear share a deep landing lane. Compensate
  // for the lower initial height of the lift before applying input tempo.
  const lift=swing.shot==='lift'
  depth=lift?6.34:6.4
  seconds=(lift?2.32:2.12)-.05*(ball.y-(lift?.68:2.55))
 }else if(swing.id==='reflex'){
  depth=4.38
  seconds=1.43
 }
 // Only a matching base stroke can activate a specialty. If assistance
 // substitutes a different stroke, its normal physics take precedence.
 if(swing.skill==='punch'&&swing.shot==='clear'){
  x=clamp(x,-2.13,2.13)
  depth=6.23
  seconds=1.29
  tempo*=1.04
 }else if(swing.skill==='push'&&swing.shot==='drive'){
  x=side*2.18
  depth=3.72
  seconds=.94
  tempo*=1.02
 }
 const target={x,y:0,z:-depth}
 // Add loft when the unadjusted flight would strike the tape.
 for(;;seconds+=.035){
  const v=solve(ball,target,seconds)
  const flight=new Flight(ball,{x:v.x*tempo,y:v.y*tempo,z:v.z*tempo},tempo*tempo)
  const path=forecast(flight)
  if(path.end!=='net'||seconds>=2.25)return {flight,path}
 }
}

// Choose flight time by the actual crossing height. The same time-scaled
// solver remains responsible for every point after the racket has released.
function overTape(ball:Vec,target:Vec,tempo:number,margin:number){
 const r=clamp(ball.z/(ball.z-target.z),.001,.999)
 const tape=netHeight(ball.x+(target.x-ball.x)*r)+margin
 let lo=.38,hi=2.55
 let time=clamp(Math.sqrt(Math.max(0,2*(tape-ball.y*(1-r))/(9.81*r*(1-r)))),lo,hi)
 for(let i=0;;i++){
  const v=solve(ball,target,time)
  const flight=new Flight(ball,{x:v.x*tempo,y:v.y*tempo,z:v.z*tempo},tempo*tempo)
  const path=forecast(flight)
  const k=path.points.findIndex(p=>p.z<=0)
  if(k<=0||i>=(margin<.10?11:8))return {flight,path}
  const a=path.points[k-1],b=path.points[k],y=a.y+(b.y-a.y)*a.z/(a.z-b.z)
  if(Math.abs(y-tape)<(margin<.10?.008:.018)&&path.end!=='net')return {flight,path}
  if(y<tape)lo=time
  else hi=time
  time=(lo+hi)/2
 }
}

// The designer and the match share one solver. Freeze launch parameters
// at contact, so an edit in the studio cannot bend an in-flight shuttle.
export function planned(ball:Vec,p:Plan){
 const target={x:p.x,y:0,z:-p.depth}
 const tempo=p.speed/100
 const base=overTape(ball,target,tempo,.115)
 if(p.loft===0)return base
 const minTime=(base.path.points.length-1)*tempo/120
 const full=clamp(2.39-ball.y*.105,2,2.36)
 const seconds=minTime+(Math.max(full,minTime)-minTime)*p.loft/100
 const v=solve(ball,target,seconds)
 const flight=new Flight(ball,{x:v.x*tempo,y:v.y*tempo,z:v.z*tempo},tempo*tempo)
 const path=forecast(flight)
 return path.end==='net'?base:{flight,path}
}

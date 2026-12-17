import curves from './footwork.json'
import {sample} from './fit'
import {clamp} from '../sim/court'

export const drills=['split','shuffle','retreat','lunge','recover','scissor'] as const
export type Movement=typeof drills[number]

// Each half step covers 43 cm. Blend across the loop join while a foot is in swing.
export function gait(step:number,walk:number,depth:number,lunge:number,tuck:number,split:number,phase:number){
 const cycle=Math.asin(Math.sin(step))/Math.PI
 const side=sample(curves.side,cycle)
 const front=Math.max(-depth,0)*walk
 const rear=Math.max(depth,0)*walk
 const reach=clamp(lunge+tuck,0,1)
 const path=sample(depth>0?curves.rear:curves.front,cycle)
 const plant=sample(tuck>lunge?curves.rear:curves.front,phase)
 const [span,height,lift,knees,tilt]=side.map((v,i)=>{
  const moving=v+(path[i]-v)*(front+rear)
  return moving+(plant[i]-moving)*reach
 })
 const weight=Math.max(walk,reach,split)
 return {
  crouch:weight*clamp((.69-height)*.61,-.035,.105),
  width:weight*clamp((span-.5)*.27,-.05,.125),
  lift:clamp(lift*.66,.052,.18),
  knee:weight*clamp((knees-.35)*.82,-.06,.27),
  tilt:weight*(tilt-.08),
  stride:cycle*.43*walk,
 }
}

export function demonstration(key:Movement,t:number){
 const pulse=Math.sin(Math.PI*t)
 const split=key==='split'?pulse:0
 const tuck=key==='scissor'?pulse:0
 const walk=key==='retreat'||key==='shuffle'||key==='recover'?Math.min(1,pulse*4):0
 const x=key==='shuffle'?1:key==='recover'?-.8:0
 const z=key==='retreat'?1:key==='recover'?.6:key==='lunge'?-1:0
 const shot:'lift'|'smash'|undefined=key==='scissor'?'smash':key==='lunge'?'lift':undefined
 return {split,tuck,walk,x,z,shot,step:t*Math.PI*4,altitude:.52*tuck}
}

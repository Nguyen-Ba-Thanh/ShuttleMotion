import type {PoseFrame} from '../vision/types'
import type {Shot} from '../sim/drill'
import {observe,distance,analyse,type Review,type Sample} from './analysis'

export class Take{
 private samples:Sample[]=[]
 private last=-Infinity
 private anchor=0
 result?:Review
 state:'hold'|'ready'|'follow'|'done'='hold'
 constructor(readonly shot:Shot){}
 push(frame:PoseFrame){
  if(this.result||!Number.isFinite(frame.captureMs)||frame.captureMs<=this.last)return
  const current=observe(frame)
  const now=frame.captureMs
  // Once the cue is shown, let a brief stall finish the take. Analysis
  // still rejects the missing interval and explains it instead of scoring.
  const stalled=now-this.last>170
  if(this.state!=='follow'&&(!current.pose||stalled&&(this.state!=='ready'||now-this.last>440))){
   this.samples=[]
   this.state='hold'
  }
  this.last=now
  if(!current.pose&&this.state!=='follow')return
  this.samples.push(current)
  this.samples=this.samples.filter(s=>now-s.ms<=1050).slice(-180)
  if(this.state==='follow'){
   if(now-this.anchor>=350){
    this.result=analyse(this.shot,this.anchor,this.samples)
    this.state='done'
   }
   return current
  }
  if(this.state==='hold'){
   const tail=this.samples.filter(s=>now-s.ms<=490)
   if(tail.length>=6&&now-tail[0].ms>=380&&tail.every(s=>s.pose&&distance(s.pose.wrist,current.pose!.wrist)<.2))this.state='ready'
   return current
  }
  const start=stalled?this.samples.at(-2):this.samples.find(s=>s.pose&&now-s.ms<=215&&now-s.ms>=65)
  if(start?.pose&&distance(start.pose.wrist,current.pose!.wrist)>.39){
   this.anchor=now
   this.state='follow'
  }
  return current
 }
}

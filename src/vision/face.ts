import type {PoseFrame} from './types'

// Measurements in the player-facing image plane only. No inferred roll or shuttle landing.
export class FaceReadout{
 private last?:{x:number;y:number;t:number;angle:number;width:number}
 private cue=''
 private until=-Infinity
 private bearing?:{at:number;value:number}
 private recent:number[]=[]
 aim(t:number,swing:number){
  const b=this.bearing
  if(!b||t<b.at||t-b.at>220)return swing*.74
  // An edge-on head is ambiguous. Keep the return in unless both signals are extreme.
  const steer=b.value
  if(Math.abs(steer)>.94&&swing*steer>.94)return 1.19*swing
  return .78*steer+.22*swing
 }
 read(frame:PoseFrame){
  const p=frame.racket?.points,t=frame.captureMs
  if(this.bearing&&t<=this.bearing.at)return
  if(!p?.rimA||!p.rimB){if(this.last&&t-this.last.t>220)this.reset();return}
  const {width:w,height:h}=frame
  const x=(1-p.tip.x)*w,y=p.tip.y*h
  const length=Math.hypot((p.tip.x-p.butt.x)*w,(p.tip.y-p.butt.y)*h)
  const dx=(p.rimB.x-p.rimA.x)*w,dy=(p.rimB.y-p.rimA.y)*h
  if(length<12||Math.hypot(dx,dy)<4)return
  const angle=Math.atan2(Math.abs(dy),Math.abs(dx))*180/Math.PI
  const width=100*Math.hypot(dx,dy)/length
  const prev=this.last
  if(width>=10&&width<=52&&Math.abs(dx)>2&&Math.min(p.rimA.confidence,p.rimB.confidence)>.6){
   const signed=Math.sign(dx)*dy/Math.hypot(dx,dy)
   const value=Math.abs(signed)<.13?0:Math.sign(signed)*Math.min(1,(Math.abs(signed)-.13)*1.4)
   const old=this.bearing
   if(!old||t-old.at>105)this.recent=[]
   this.recent.push(value)
   if(this.recent.length>3)this.recent.shift()
   // Reject a lone swapped tilt. Two consistent new frames can still change direction.
   const filtered=this.recent.length===3?[...this.recent].sort((a,b)=>a-b)[1]:value
   this.bearing={at:t,value:old&&t-old.at<190?old.value*.3+filtered*.7:filtered}
  }
  if(!prev||t-prev.t>260||t<=prev.t){
   this.last={x,y,t,angle,width};this.cue=''
  }else if(t-prev.t>=80&&(x!==prev.x||y!==prev.y)){
   const u=x-prev.x,v=y-prev.y
   if(Math.hypot(u,v)>length*.36){
    const direction=Math.atan2(Math.abs(v),Math.abs(u))*180/Math.PI
    this.cue=direction>22&&direction<68?(u>0?'Vung chéo phải':'Vung chéo trái'):direction>=68?'Vung dọc':'Vung ngang'
    this.until=t+450
   }
   this.last={x,y,t,angle:prev.angle*.35+angle*.65,width:prev.width*.35+width*.65}
  }
  return {angle:Math.round(this.last!.angle),width:Math.round(this.last!.width),cue:t<this.until?this.cue:''}
 }
 reset(){this.bearing=undefined;this.recent=[];this.last=undefined;this.until=-Infinity;this.cue=''}
}


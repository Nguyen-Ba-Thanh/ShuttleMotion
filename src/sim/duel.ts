import type {Technique} from '../coach/technique'
import type {Variant} from '../coach/profile'
import {Drill,type Shot} from './drill'
import {Flight,court,clamp,step,type Vec} from './court'
import {inferno,intercept,counter} from './inferno'
import {outgoing} from './shots'
import {roster,type Levels} from './profiles'

export const serveSide=(score:number)=>score%2===0?1:-1
export function legalLanding(p:{x:number;z:number},service?:number){
 return p.z<0&&p.z>=-court.halfLength&&Math.abs(p.x)<=court.halfWidth&&
  (service===undefined||p.z<=-court.service&&p.x*service<=0)
}
const turn=({x,y,z}:Vec)=>({x:-x,y,z:-z})
export const bots=[
 {name:'Dễ',reaction:.30,speed:2.9,width:.53,seconds:1.62,error:.45},
 {name:'Vừa',reaction:.24,speed:3.45,width:.8,seconds:1.39,error:.24},
 {name:'Khó',reaction:.12,speed:4.7,width:.97,seconds:1.18,error:.1},
 {...inferno,width:1,error:0},
]
export type Board={score:number[];server:number;rally:number;best:number;winner:number;limit:number;reason:string;level:number}
export class Duel implements Board{
 sides:Drill[]
 score=[0,0]
 server=0
 rally=0
 best=0
 winner=-1
 reason=''
 private count=0
 private clock=0
 private delay=0
 private receiver=1
 private service?:number
 private botOffset=0
 private reaction=0
 private rush=0
 private botAim=0
 private botDepth=0
 private plan?:ReturnType<typeof intercept>
 private lastLane=0
 private shortServe=false
 private nextRead=0
 constructor(levels:Levels,public limit=5,public level=1,private seed=42){
  this.sides=[new Drill('practice',levels),new Drill('practice',roster[0].levels)]
  for(const [i,g] of this.sides.entries()){
   g.rival=this.sides[1-i]
   g.humanSingles=i===0||level<0
  }
  if(level===3)this.sides[1].footwork=inferno
  this.prepare()
 }
 private random(){
  this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
  return this.seed/4294967296
 }
 private prepare(){
  this.plan=undefined;this.shortServe=false
  this.rally=0;this.delay=1.15;this.reason=''
  for(const [index,side] of this.sides.entries()){
   side.stageSingles(serveSide(this.score[this.server]))
   side.servingNow=index===this.server
  }
 }
 command(index:number,shot:Shot|'jump',aim:number,lag=0,depth=0,power=1,skill?:Variant,custom?:Technique){
  const g=this.sides[index]
  if(!g||g.paused||this.winner!==-1||!Number.isFinite(aim))return
  if(shot==='jump'){g.jump(aim,Number.isFinite(depth)?depth:0);return}
  if(g.phase==='ready'){
   if(index!==this.server)return
   shot='serve'
  }else if(g.phase!=='feed'||shot==='serve')return
  g.input({id:'duel'+ ++this.count,shot,power,custom:this.level>=0&&index===0&&shot!=='serve'?custom:undefined,skill:this.level>=0&&index===0?skill:undefined,at:g.time-clamp(lag,0,.2),lane:clamp(aim,-1.25,1.25)})
  if(g.struck)this.transfer(index)
 }
 private transfer(index:number){
  const hitter=this.sides[index],receiver=this.sides[1-index]
  const {ball,swing}=hitter.struck!
  if(this.rally&&receiver.swing)receiver.outcome?.(receiver.swing,true)
  hitter.struck=undefined
  hitter.servingNow=false
  const serve=swing.shot==='serve'
  const cpu=index===1&&this.level>=0
  const settings=bots[this.level]
  const attack=swing.shot==='smash'
  this.service=serve?serveSide(this.score[index]):undefined
  const aim=serve?-this.service!*(1.05+clamp(swing.lane,-1,1)*.58):swing.lane*2.25
  const short=serve&&cpu&&this.shortServe
  const depth=serve?(short?2.38:5.45):cpu?this.botDepth:swing.shot==='clear'?6.19:5.7
  const seconds=serve?(short?.94:1.56):cpu?settings.seconds:swing.shot==='drive'?1.22:1.52
  const {flight,path}=outgoing(ball,swing,aim,depth,seconds)
  const at=path.points.findIndex((p,i)=>p.z<-.25&&p.y<=1.45&&i>0&&path.points[i-1].y>p.y)
  const point=path.points[at<0?path.points.length-1:at]
  const cue={x:clamp(-point.x-.3*receiver.hand,-2.36,2.36),z:clamp(-point.z+.72,1.25,6.06)}
  this.receiver=1-index
  this.rally++;this.best=Math.max(this.best,this.rally)
  hitter.flight=flight;hitter.previousBall=ball;hitter.returns++
  receiver.receive(new Flight(turn(ball),turn(flight.v),flight.gravityScale),cue,swing.shot)
  if(this.level===3){
   if(cpu){
    // Recover toward the likely straight reply, pressing in after a short ball.
    hitter.target={x:clamp(aim*.19,-.46,.46),z:short||swing.shot==='drop'?2.8:attack?3.05:3.55}
   }else{
    this.plan=intercept(receiver,path.points,hitter.player.z<=4.45)
    this.reaction=inferno.reaction
    this.nextRead=receiver.time
   }
  }else if(this.receiver===1&&this.level>=0){
   const travel=Math.hypot(cue.x-receiver.player.x,cue.z-receiver.player.z)
   // Wrong-footed steps and recovery time compound when the attacker changes corners.
   const pressure=clamp((travel-1.2)/2.4+(attack?.38:0),0,1)
   const fatigue=clamp((this.rally-4)/18,0,1)
   const late=!serve&&this.random()<(pressure*.42+fatigue*.52+.12)*(1.1-.22*this.level)
   this.reaction=settings.reaction+(late?.19+.18*pressure:0)+fatigue*.14
   this.rush=late?1:0
   this.botOffset=(2*this.random()-1)*settings.error
   const open=this.sides[0].player.x>=0?1:-1
   const side=this.random()<.44+.19*this.level?open:-open
   this.botAim=side*(.46+.54*this.random())*settings.width
   this.botDepth=this.random()<.14+.12*this.level?2.15+.62*this.random():5.12+this.random()*1.14
  }
 }
 private press(g:Drill){
  const plan=this.plan
  if(!plan||g.phase!=='feed'||!g.awaitingSwing)return
  this.reaction-=step
  if(this.reaction>0)return
  const left=plan.at-g.time
  if(!g.jumping){
   g.target={x:plan.x,z:plan.z}
   if(plan.jump&&left<=g.airTime*.48){
    plan.jump=false
    if(left>.18&&this.sides[0].player.z<=4.45&&Math.hypot(g.player.x-plan.x,g.player.z-plan.z)<.65)this.command(1,'jump',0)
   }
  }
  if(left>(g.jumping?.31:.24)||g.time<this.nextRead)return
  this.nextRead=g.time+.025
  if(!g.readyToHit(0))return
  const reply=counter(plan,this.sides[0].player,this.lastLane,this.random())
  this.lastLane=reply.side
  this.botDepth=reply.depth
  const lane=reply.side*(.93+.145*this.random())
  this.command(1,g.jumping?'smash':reply.shot,lane,0,0,1.09)
 }
 private think(){
  const g=this.sides[1],b=bots[this.level]
  if(g.phase==='ready'){
   if(this.server===1&&this.delay<=0){
    if(this.level===3)this.shortServe=this.random()<.58
    this.command(1,'serve',this.level===3?(this.random()<.5?-.94:.99):this.random()-.5)
   }
   return
  }
  if(this.level===3){this.press(g);return}
  const defend=g.phase==='feed'
  this.reaction-=step
  if(defend&&this.reaction>0)return
  const x=defend?g.cue.x+this.botOffset:0,z=defend?g.cue.z+this.botOffset:3.65
  const dx=x-g.target.x,dz=z-g.target.z
  const fraction=Math.min(1,step*b.speed/Math.max(.001,Math.hypot(dx,dz)))
  g.target={x:g.target.x+dx*fraction,z:g.target.z+dz*fraction}
  if(!defend||!g.awaitingSwing)return
  const gap=Math.hypot(x-g.player.x,z-g.player.z)
  if(gap>1.13+this.level*.10-this.rush*.49||!g.readyToHit(.07))return
  const high=g.flight!.p.y>2.25
  this.command(1,this.botDepth<3?'drop':high&&this.level>0?'smash':'drive',this.botAim)
 }
 private award(who:number,reason:string){
  this.score[who]++
  this.server=who;this.reason=reason
  if(this.score[who]>=this.limit)this.winner=who
  this.delay=1.55
  for(const g of this.sides){
   g.phase=this.winner<0?'recovery':'results'
   g.flight=undefined;g.terminal=undefined
  }
 }
 tick(dt:number){
  if(this.sides.some(g=>g.paused)||this.winner>=0)return
  this.clock+=clamp(dt,0,.25)
  while(this.clock+1e-9>=step&&this.winner<0){
   this.clock-=step;this.delay-=step
   if(this.sides[0].phase==='recovery'){
    if(this.delay<=0)this.prepare()
    continue
   }
   if(this.level>=0)this.think()
   for(const g of this.sides)g.tick(step)
   const g=this.sides[this.receiver],other=this.sides[1-this.receiver]
   if(g.struck){this.transfer(this.receiver);continue}
   if(!this.rally||!g.flight)continue
   if(g.terminal){
    const point=turn(g.flight.p)
    const valid=g.terminal==='in'&&legalLanding(point,this.service)
    if(other.swing)other.outcome?.(other.swing,valid)
    if(g.swing)g.outcome?.(g.swing,false)
    this.award(valid?1-this.receiver:this.receiver,valid?'Cầu trong sân':g.terminal==='net'?'Chạm lưới':this.service?'Sai ô giao':'Ngoài sân')
   }else if(other.flight){
    other.previousBall=other.flight.p
    other.flight.p=turn(g.flight.p);other.flight.v=turn(g.flight.v)
   }
  }
 }
}


import {baseOf,type Technique} from '../coach/technique'
import type {Variant} from '../coach/profile'
import { clamp, court, distance, Flight, gravity, mix, solve, step, type Vec } from './court'
import { outgoing } from './shots'
import { values, type Levels } from './profiles'

export const strokes = ['smash','clear','drop','drive','lift','serve'] as const
export type DropFeed = 'high'|'low'|'alternate'
export type Shot = typeof strokes[number]
export type Mode = 'defense' | 'serve' | 'practice'
export type Phase = 'countdown' | 'ready' | 'feed' | 'return' | 'recovery' | 'results'
export type Swing = { id: string; at: number; shot: Shot; lane: number; power?:number; skill?:Variant; custom?:Technique; touch?:number; adjustment?: Vec; reach?:Vec }
const heights = { smash:2.65, clear:2.55, drop:2.4, drive:1.55, lift:.68, serve:1.05 }
const forward={lift:.94,drive:.7,serve:.75,smash:.37,clear:.37,drop:.37}
const feedHeights = [1.55, .68, 2.4, 1.55, 2.65, 2.55]
const timeOfFlight = { smash:.97, clear:1.85, drop:1.5, drive:1.1, lift:1.7, serve:1.58 }
// Local head positions before acceleration and at the end of the follow-through.
// Keep these segments linear so continuous collision detection can sweep each one.
const arcs:Record<Shot,[number[],number[]]>={
  smash:[[.54,1.86,.53],[-.51,.99,-.62]],
  clear:[[.57,1.82,.37],[-.25,1.56,-.76]],
  drop:[[.55,1.88,.28],[.25,1.85,-.85]],
  drive:[[.89,1.4,.03],[-.28,1.44,-.84]],
  lift:[[.69,.33,-.48],[.25,1.72,-1.08]],
  serve:[[.51,.87,-.53],[-.22,1.39,-.9]],
}
// Keep velocity changes on explicit knots shared with the swept collision solver.
const smashKnots=[-.19,-.09,0,.064,.19]
function travel(shot:Shot,time:number){
  const t=Math.min(.19,Math.abs(time))
  if(shot==='lift'){
    const knot=time<0?.08:.07
    const fraction=time<0?.61:.54
    return t<=knot?fraction*t/knot:fraction+(1-fraction)*(t-knot)/(.19-knot)
  }
  if(shot!=='smash')return t/.19
  const knot=time<0?.09:.064
  const fraction=time<0?.78:.61
  return t<=knot?fraction*t/knot:fraction+(1-fraction)*(t-knot)/(.19-knot)
}
export function angles(shot:Shot,time:number,hand=1){
  const pitch={smash:-.22,clear:-.14,drop:-.28,drive:-.78,lift:-2.38,serve:-1.93}
  const high=shot==='smash'||shot==='clear'||shot==='drop'
  const turn=travel(shot,time)*Math.sign(time)
  const x=shot==='lift'?-2.12+turn*(turn<0?.48:1.09):shot==='serve'?-1.92+turn*.68:
    pitch[shot]-turn*(shot==='smash'?1.37:high?1.09:.29)
  const z=hand*(shot==='lift'?-.26+.15*turn:turn*(shot==='drop'?.24:shot==='drive'?1.13:.57))
  const reset=clamp((Math.abs(time)-.19)/.31,0,1)
  return {x:x+(-.68-x)*reset,y:hand*(.18+(shot==='smash'?.65*turn*(1-reset):0)),z:z+(-hand*.26-z)*reset}
}
export function racket(player: Vec, shot: Shot, time: number, hand = 1, adjustment?:Vec,reach?:Vec,touch?:number): Vec {
  const soft=shot==='drop'&&touch!==undefined
  // A soft block meets the shuttle in front and absorbs it with very little follow-through.
  const side=soft?(time<0?[.56,touch+.055,-.55]:[.35,touch+.115,-.995]):arcs[shot][time<0?0:1]
  const progress=travel(shot,time)
  const reset=clamp((Math.abs(time)-.19)/.31,0,1)
  const pose=(axis:keyof Vec,i:number,contact:number,rest:number,sign=1)=>{
    const delta=(adjustment?.[axis]??0)+(reach?.[axis]??0)
    return player[axis]+(sign*contact+delta)*(1-progress)+sign*(side[i]*(progress-reset)+rest*reset)
  }
  return {x:pose('x',0,shot==='serve'?-.035:.4,.55,hand),y:pose('y',1,soft?touch:heights[shot],1.58),z:pose('z',2,soft?-.86:-forward[shot],-.78)}
}
type Sample = { time: number; ball: Vec; player: Vec }
export class Drill {
  time = 0
  phase: Phase = 'countdown'
  player: Vec = { x:0,y:0,z:3.65 }
  target = { x:0,z:3.65 }
  paused = false
  firstPerson: boolean
  flight?: Flight
  swing?: Swing
  focus?:Shot
  lesson?:Technique
  readonly trials:{peak:number;duration:number;x:number;depth:number}[]=[]
  private trialPeak=0
  dropFeed:DropFeed='high'
  get lowDrop(){
    return this.lesson?this.lesson.kind==='block':this.focus==='drop'&&
      (this.dropFeed==='low'||this.dropFeed==='alternate'&&this.feedNumber%2===0)
  }
  private get feedHeight(){
    return this.lowDrop?.94:this.focus?heights[this.focus]:feedHeights[(this.feedNumber-1)%feedHeights.length]
  }
  outcome?:(s:Swing,legal:boolean)=>void
  lastContact?:{point:Vec;at:number;shot:Shot;airborne:boolean}
  assist=true
  minimumApproach=0
  cameraControl=false
  singles=false
  servingNow=false
  rival?:Drill
  struck?:{ball:Vec;swing:Swing}
  terminal?:'net'|'in'|'out'
  stageSingles(side:number){
    this.singles=true
    this.phase='ready'
    this.flight=this.swing=this.assisted=this.lastContact=this.previousBall=this.approach=undefined
    this.struck=this.terminal=undefined
    this.jumpAt=-10;this.history=[];this.seen.clear();this.feedback=''
    this.velocity={x:0,z:0};this.remaining=0
    this.player=this.previousPlayer={x:side*1.02,y:0,z:3.55}
    this.target=this.cue={x:this.player.x,z:this.player.z}
  }
  private bodySmash=false
  receive(f:Flight,cue:{x:number;z:number},incoming?:Shot){
    this.bodySmash=incoming==='smash'&&this.humanSingles
    this.terminal=undefined;this.phase='feed';this.feedback=''
    this.flight=f;this.previousBall={...f.p};this.cue=cue;this.history=[]
    this.feedAt=this.time;this.attempts++
    this.swing=this.assisted=this.approach=undefined
  }
  private assisted?:Swing
  private highRequest?:Swing
  private drift={x:0,z:0}
  get airTime(){return 2.2*Math.sqrt(2*this.stats.jump/gravity)}
  get jumping(){return this.time-this.jumpAt<this.airTime}
  get takeoff(){return this.jumpAt}
  set takeoff(t:number){this.jumpAt=t}
  private altitude(at:number){
    const fraction=(at-this.jumpAt)/this.airTime
    return Math.max(0,4*this.stats.jump*fraction*(1-fraction))
  }
  private approach?:{start:number;end:number;x:number;z:number}
  get canRevise(){return this.phase==='feed'&&!this.cameraControl&&(!this.singles||this.humanSingles)}
  get awaitingSwing(){return !this.swing||(this.cameraControl||this.singles)&&this.swing!==this.assisted&&this.time-this.swing.at>.32}
  get canReceive(){return this.readyToHit(0)}
  readyToHit(delaySeconds:number){
    if(this.phase!=='feed'||!this.assist||this.paused||!this.awaitingSwing)return false
    const query:Swing={id:'preview',lane:0,shot:this.jumping?'smash':this.focus??'drive',custom:this.lesson,at:this.time-clamp(delaySeconds,0,.22)}
    return this.schedule(query,false)!==query
  }
  humanSingles=false
  footwork?:{speed:number;acceleration:number}
  private schedule(input:Swing,commit=true,keepShot=false){
    const air=this.jumping
    const soft=!air&&input.shot==='drop'&&input.custom?.kind!=='drop'
    if(!this.assist||!this.flight||this.flight.p.y<=0){
      if(commit)this.approach=undefined
      if(soft&&this.flight&&this.flight.p.y<2.03)return {...input,touch:clamp(this.flight.p.y,.24,2)}
      return input
    }
    const trial=this.flight.clone()
    const position={...this.player},velocity={...this.velocity}
    let best=Infinity
    let result=input
    let endpoint
    const lift=!air&&input.shot==='lift'
    const choices=new Set<Shot>(keepShot||input.custom||soft||this.focus===input.shot?[input.shot]:air?[input.shot==='drive'?'smash':input.shot]:lift?['lift']:[input.shot,'drive','lift','clear'])
    const horizon=air?(this.cameraControl?.66:.60)+clamp(this.time-input.at,0,.14):this.humanSingles?
      (this.cameraControl?1.15:1.09)+clamp(this.time-input.at,0,.14):(this.cameraControl?.93:.82)
    // At the first receive prompt the shuttle may still be above the head.
    // Wait for the low interception when the user specifically asks for a lift.
    const until=input.at+(lift?Math.max(horizon,1.16):horizon)+(commit&&!air?.085:0)
    for(let at=this.time+step;at<=until+1e-9;at+=step){
      if(trial.advance())break
      this.move(position,velocity,at)
      position.y=this.altitude(at)
      if(this.singles&&trial.p.z<=.07)continue
      if(air&&(position.y<.075||trial.p.y<2.12))continue
      for(const shot of choices){
        if(this.lowDrop&&trial.p.y>1.49)continue
        if(input.custom?.kind==='block'&&(!soft||trial.p.y>=2.03))continue
        if(input.custom?.kind==='drop'&&trial.p.y<2.03)continue
        const touch=soft&&trial.p.y<2.03?clamp(trial.p.y,.24,2):undefined
        if(touch!==undefined&&trial.p.y<.18)continue
        const socket=racket(position,shot,0,this.hand,undefined,undefined,touch)
        const offSide=(trial.p.x-position.x)*this.hand<-.06
        const high=shot==='smash'||shot==='clear'||(shot==='drop'&&touch===undefined)
        // Wait for a descending shuttle instead of scheduling a grounded
        // strike beyond the hand + shaft. Airborne contact has its own window.
        if(!air&&(high&&trial.p.y>2.73||shot==='lift'&&trial.p.y>1.025))continue
        // On the non-racket side, plant under the shuttle. The shaft can
        // cross above the head or sweep across in front on a low return.
        // On a forehand lift keep the shuttle outside the leading knee.
        const across=offSide&&(this.humanSingles||!this.singles)?(high?.73:.49)*this.hand:
          lift&&!offSide?-.43*this.hand:0
        const dx=trial.p.x-socket.x+across,dy=trial.p.y-socket.y,dz=trial.p.z-socket.z
        const lateral=Math.hypot(dx,dz)
        if(lateral>(air?1.04:1.68))continue
        // Camera lanes are shorter. A stationary center player still must move.
        if(this.feedNumber&&this.cue.x!==0&&Math.abs(this.cue.x-position.x)>Math.min(1.68,Math.max(0,this.settings.width-this.minimumApproach)))continue
        // Plant first, then let the shoulder and racket finish the reach.
        const stride=air?0:Math.min(1.108,3.95*(at-this.time),lateral*.79)
        const f=stride/Math.max(.001,lateral)
        const x=clamp(position.x+dx*f,-court.halfWidth, court.halfWidth)
        const z=clamp(position.z+dz*f,1,6.2)
        const rx=dx-(x-position.x),rz=dz-(z-position.z)
        const horizontal=air?.7:shot==='lift'||touch!==undefined?.63:shot==='drive'?.61:across?.51:.46
        const factor=Math.min(1,horizontal/Math.max(.001,Math.hypot(rx,rz)))
        const reach={x:rx*factor,y:clamp(dy,air?-.55:-.38,air?.23:.19),z:rz*factor}
        const gap=Math.hypot(rx-reach.x,dy-reach.y,rz-reach.z)
        const preserveAttack=this.humanSingles&&input.shot==='smash'
        const touchCost=touch===undefined?0:.16+(at-this.time)*.39
        const cost=touchCost+gap+Math.hypot(lateral,dy)*.17+Math.abs(dy)*(lift?.6:.14)+(input.shot===shot?0:preserveAttack?1:input.shot==='drive'?.025:.19)
        if(gap>.32||cost>=best)continue
        best=cost
        const scale=Math.min(1,.12/Math.max(.0001,gap))
        const adjustment={x:(rx-reach.x)*scale,y:(dy-reach.y)*scale,z:(rz-reach.z)*scale}
        // Include the outer playable string bed in the arm target. This keeps
        // a marginal hit centered without enlarging the correction vector.
        const aim={x:rx-across-adjustment.x,y:dy-adjustment.y,z:rz-adjustment.z}
        result={...input,shot,at,adjustment,reach:aim,touch}
        endpoint=air?undefined:{start:this.time,end:at,x,z}
      }
    }
    if(commit){
      this.approach=endpoint
      this.assisted=result===input?undefined:result
    }
    if(commit&&soft&&result===input&&this.flight.p.y<2.03)
      return {...input,touch:clamp(this.flight.p.y,.24,2)}
    return result
  }
  cue = {x:0,z:3.65}
  feedback = ''
  attempts = 0
  returns = 0
  streak = 0
  best = 0
  lanes = new Set<number>()
  misses: Record<string,number> = {}
  response: number[] = []
  previousBall?: Vec
  previousPlayer = this.player
  interpolation = 0
  private velocity = { x:0,z:0 }
  private remaining = 3
  private jumpAt = -10
  private accumulator = 0
  private history: Sample[] = []
  private seen = new Set<string>()
  private feedAt = 0
  private feedNumber = 0
  // The animation can prepare a receive. This never queues a gameplay command.
  get preparation(){
    if(this.phase!=='feed'||this.swing||!this.flight||!this.feedNumber)return
    const left=this.feedAt+1.35/this.settings.pace-this.time
    if(left>.5||left<-.24||Math.hypot(this.cue.x-this.player.x,this.cue.z-this.player.z)>1.69)return
    const height=this.feedHeight
    const shot:Shot=this.focus??(height<1?'lift':height>2?'clear':'drive')
    const windup=left<0?.17-left*1.38:Math.max(.17,left)
    return {shot,at:this.time+windup,adjustment:undefined,reach:undefined,touch:this.lowDrop?height:undefined}
  }
  get split(){
    const elapsed=this.phase==='ready'?-this.remaining:this.phase==='feed'?this.time-this.feedAt:1
    return this.mode!=='serve'&&!this.jumping&&Math.abs(elapsed)<.15?Math.cos(elapsed*Math.PI/.3)**2:0
  }
  get releaseIn(){return this.phase==='ready'?this.remaining:0}
  private readonly stats
  constructor(public mode: Mode, levels: Levels, private seed = 42, public hand = 1,
    public settings = { pattern:'alternating', pace:1, lead:.7, rest:1, width:2.05, limit:20, depth:true }) {
    this.stats = values(levels)
    this.firstPerson = mode === 'serve'
  }
  private launchVector(side:number,depth:number){
    const {player:p,airTime:duration}=this
    let x=0,z=0,best=Infinity
    const flight=this.phase==='feed'&&this.flight
    if(this.assist&&flight){
      const trial=flight.clone()
      for(let t=step;t<duration*.86;t+=step){
        if(trial.advance())break
        const b=trial.p
        if(t<.1||b.y<2.12||b.z<.08)continue
        const height=b.y-this.altitude(this.time+t)-heights.smash
        const dz=b.z+forward.smash-p.z
        const dx=b.x-p.x
        const cost=Math.abs(height)+Math.abs(dz)*.32+Math.abs(t/duration-.5)*.8
        if(cost>=best||Math.abs(height)>.61||Math.abs(dz)>1.65)continue
        best=cost
        const preferred=dx*this.hand<0?.16:.34
        const factor=duration/Math.max(.32*duration,t)
        x=Math.sign(dx)*Math.max(0,Math.abs(dx)-preferred)*factor
        z=Math.sign(dz)*Math.max(0,Math.abs(dz)-.08)*factor
      }
    }
    const manual=(axis:'x'|'z',input:number,auto:number)=>{
      if(input)return clamp(input,-1,1)*1.16
      const momentum=this.velocity[axis]*duration*.42
      return best===Infinity?momentum:auto+clamp(momentum,-.21,.21)
    }
    x=manual('x',side,x);z=manual('z',depth,z)
    const scale=Math.min(1,1.32/Math.max(.001,Math.hypot(x,z)))
    return {x:clamp(p.x+x*scale,-court.halfWidth,court.halfWidth)-p.x,
            z:clamp(p.z+z*scale,1,6.2)-p.z}
  }
  jump(side=0,depth=0) {
    if(this.singles&&this.phase!=='feed')return
    if(!this.paused && this.time-this.jumpAt >= this.airTime+this.stats.recovery){
      this.bodySmash=false
      const pending=this.swing===this.assisted?this.swing:undefined
      if(pending)this.swing=this.assisted=undefined
      this.approach=undefined
      this.jumpAt=this.time
      this.drift=this.launchVector(side,depth)
      this.velocity={x:0,z:0}
      if(pending&&pending.at>=this.time&&this.highRequest?.id===pending.id){
        const {id,shot,lane,power,skill,custom}=this.highRequest
        this.swing=this.schedule({id,shot,lane,power,skill,custom,at:this.time})
      }
      if(!this.cameraControl&&(this.drift.x||this.drift.z))
        this.target={x:this.player.x+this.drift.x,z:this.player.z+this.drift.z}
    }
  }
  pause(paused: boolean) {
    this.paused=paused
    if(this.singles)return
    this.approach=undefined
    this.swing=undefined
    this.history=[]
    this.accumulator=0
  }
  input(swing: Swing) {
    if(swing.custom&&baseOf(swing.custom.kind)!==swing.shot)return
    if(this.paused || this.seen.has(swing.id) || this.time-swing.at>.45 || swing.at>this.time+.03) return
    const revision=this.canRevise&&!!this.swing
    if(this.phase==='feed'&&!this.awaitingSwing&&!revision)return
    this.seen.add(swing.id)
    if ((this.mode==='serve'||this.singles) && this.phase==='ready' && swing.shot==='serve') {
      this.swing=swing
      this.attempts++
      this.launchReturn(racket(this.player,'serve',0,this.hand),swing)
    } else if(this.phase==='feed' && swing.shot!=='serve') {
      this.bodySmash=false
      this.highRequest=['smash','clear','drop'].includes(swing.shot)?swing:undefined
      // A change of mind is a new reach from here. It cannot hit a past frame.
      this.swing=revision?this.schedule({...swing,at:this.time},true,true):this.schedule(swing)
      if(revision)return
      for(let i=1;i<this.history.length && this.phase==='feed';i++) this.contact(this.history[i-1],this.history[i])
    }
  }
  tick(seconds: number) {
    if (this.paused) return
    this.accumulator += clamp(seconds,0,.25)
    while(this.accumulator >= step) {
      this.previousPlayer=this.player
      this.previousBall=this.flight?.p
      this.advance()
      this.accumulator-=step
    }
    this.interpolation=this.accumulator/step
  }
  private prepare() {
    this.lastContact=undefined
    this.phase='ready'
    this.remaining=this.settings.lead
    this.flight=undefined
    this.history=[]
    this.swing=undefined
    this.seen.clear()
    this.feedback=''
    this.firstPerson=this.mode==='serve'
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    const order = this.cameraControl&&this.mode==='practice'?[0,-1,0,1]:[-1,0,1,0]
    const lane = this.settings.pattern==='random' ? this.seed%3-1 : this.settings.pattern==='center' ? 0 : order[this.feedNumber%order.length]
    this.cue={x:lane*this.settings.width,z:this.settings.depth?(this.cameraControl?[3.65,2.55,4.75]:[3.65,3.05,4.1])[this.feedNumber%3]:3.65}
  }
  private feed() {
    this.attempts++
    this.feedNumber++
    this.phase='feed'
    this.feedAt=this.time
    const origin={x:0,y:3.1,z:-4.6}
    const y=this.feedHeight
    const contact={...this.cue,x:this.cue.x+.4*this.hand,y,z:this.cue.z-(y<1?forward.lift:y<2?forward.drive:forward.clear)}
    this.flight=new Flight(origin,solve(origin,contact,1.35/this.settings.pace))
  }
  private contact(from: Sample,to: Sample) {
    const swing=this.swing
    const airborne=from.player.y>0||to.player.y>0
    const window=swing===this.assisted ? .001 : airborne ? (this.assist?.16:.09) : .25
    if(!swing || to.time-swing.at < -window || from.time-swing.at>window) return
    const span=to.time-from.time
    if(span<=0)return
    const lo=clamp((swing.at-window-from.time)/span,0,1)
    const hi=clamp((swing.at+window-from.time)/span,0,1)
    const offset=(t:number):Vec=>{
      const ball=mix(from.ball,to.ball,t)
      const socket=racket(mix(from.player,to.player,t),swing.shot,from.time+span*t-swing.at,this.hand,swing.adjustment,swing.reach,swing.touch)
      return {x:ball.x-socket.x,y:ball.y-socket.y,z:ball.z-socket.z}
    }
    // The racket path changes slope at impact and at the reach clamp.
    const knots=swing.shot==='smash'?smashKnots:swing.shot==='lift'?[-.19,-.08,0,.07,.19]:[-.19,0,.19]
    const cuts=[lo,...knots.map(at=>(swing.at+at-from.time)/span).filter(t=>t>lo&&t<hi),hi]
    for(let i=1;i<cuts.length;i++){
      const a=offset(cuts[i-1]),b=offset(cuts[i])
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
      const magnitude=dx*dx+dy*dy+dz*dz
      const t=magnitude ? clamp(-(a.x*dx+a.y*dy+a.z*dz)/magnitude,0,1) : 0
      if(this.singles&&mix(from.ball,to.ball,cuts[i-1]+(cuts[i]-cuts[i-1])*t).z<=0)continue
      if(distance(mix(a,b,t),{x:0,y:0,z:0})>.29)continue
      this.response.push(Math.max(0,swing.at-this.feedAt))
      this.lanes.add(Math.sign(this.cue.x))
      this.launchReturn(mix(from.ball,to.ball,cuts[i-1]+(cuts[i]-cuts[i-1])*t),swing)
      return
    }
  }
  private launchReturn(ball: Vec,swing: Swing) {
    if(this.singles){
      this.struck={ball,swing};this.phase='return';this.history=[]
      this.lastContact={point:{...ball},at:this.time,shot:swing.shot,airborne:this.player.y>.05}
      return
    }
    const lane=clamp(swing.lane,-1,1)
    const depth=swing.shot==='serve'?3.8:5.6
    const gear=clamp(this.stats.power/1.06,.8,1.2)
    this.lastContact={point:{...ball},at:this.time,shot:swing.shot,airborne:this.player.y>.05}
    this.trialPeak=ball.y
    this.previousBall=ball
    this.flight=outgoing(ball,swing,lane*1.45,depth,timeOfFlight[swing.shot],gear).flight
    this.phase='return'
    this.firstPerson=false
    this.feedback='Chạm cầu'
    this.history=[]
  }
  private finish(reason: string) {
    if(reason==='hit') {
      this.returns++
      this.best=Math.max(this.best,++this.streak)
    } else {
      this.streak=0
      this.misses[reason]=(this.misses[reason] ?? 0)+1
    }
    if(this.swing)this.outcome?.(this.swing,reason==='hit')
    this.feedback=reason
    this.phase='recovery'
    this.remaining=this.settings.rest+this.stats.recovery
    this.flight=undefined
    this.history=[]
  }
  private move(p:Vec,velocity:{x:number;z:number},at=this.time){
    const elapsed=at-this.jumpAt
    if(elapsed>0&&elapsed<this.airTime+step){
      // The real player and the contact search integrate identical horizontal momentum.
      const fraction=Math.min(step,elapsed,this.airTime+step-elapsed)/this.airTime
      p.x=clamp(p.x+this.drift.x*fraction,-court.halfWidth,court.halfWidth)
      p.z=clamp(p.z+this.drift.z*fraction,1,6.2)
      return
    }
    if(this.footwork){
      // The contact predictor and the actual player share this bounded run.
      const {speed,acceleration}=this.footwork
      const dx=this.target.x-p.x,dz=this.target.z-p.z
      const distance=Math.max(.001,Math.hypot(dx,dz))
      const rate=Math.min(14,speed/distance,Math.sqrt(1.55*acceleration/distance))
      const ax=dx*rate-velocity.x,az=dz*rate-velocity.z
      const k=Math.min(1,acceleration*step/Math.max(.001,Math.hypot(ax,az)))
      velocity.x+=ax*k;velocity.z+=az*k
      p.x=clamp(p.x+velocity.x*step,-court.halfWidth,court.halfWidth)
      p.z=clamp(p.z+velocity.z*step,1,6.2)
      return
    }
    for(const axis of ['x','z'] as const){
      const wanted=clamp(this.target[axis],axis==='x'?-court.halfWidth:1,axis==='x'?court.halfWidth:6.2)
      const speed=this.stats.speed*(this.cameraControl?1.43:1)
      const acceleration=this.cameraControl?32:16
      const desired=clamp((wanted-p[axis])*(this.cameraControl?12:8),-speed,speed)
      velocity[axis]+=clamp(desired-velocity[axis],-acceleration*step,acceleration*step)
      p[axis]+=velocity[axis]*step
    }
  }
  private advance() {
    if(this.phase==='results') return
    this.time+=step
    if(this.singles&&(this.phase==='ready'||this.phase==='recovery'))return
    const p={...this.player}
    const approach=this.approach
    if(approach&&this.time<=approach.end+.04){
      // Consume a fraction of the remaining displacement so repeated inputs
      // retarget from the current pose, without snapping to a new origin.
      const duration=approach.end-approach.start
      const ease=(t:number)=>{
        const u=clamp((t-approach.start)/duration,0,1)
        return u*u*(3-2*u)
      }
      const old=ease(this.time-step)
      const portion=old===1?0:(ease(this.time)-old)/(1-old)
      for(const axis of ['x','z'] as const){
        p[axis]+=(approach[axis]-p[axis])*portion
        this.velocity[axis]=0
      }
    }else{
      this.approach=undefined
      this.move(p,this.velocity)
    }
    p.y=this.altitude(this.time)
    this.player=p
    this.remaining-=step
    if(this.phase==='countdown' && this.remaining<=0) this.prepare()
    if(this.phase==='ready' && this.remaining<=0 && this.mode!=='serve') this.feed()
    if(this.phase==='recovery' && this.remaining<=0) {
      if((this.focus||this.mode==='defense') && this.attempts>=this.settings.limit) this.phase='results'
      else this.prepare()
    }
    if(!this.flight||this.singles&&this.phase!=='feed') return
    const phase=this.phase
    const end=this.flight.advance()
    if(phase==='feed') {
      if(this.singles&&end){this.terminal=end;return}
      const sample={time:this.time,ball:this.flight.p,player:this.player}
      const previous=this.history.at(-1)
      this.history.push(sample)
      if(this.history.length>84) this.history.shift()
      // Last-chance block only inside the torso corridor. A voluntary
      // stroke or takeoff has priority for the entire incoming shot.
      if(previous&&this.bodySmash&&this.assist&&!this.jumping&&!this.swing){
        const b=sample.ball,dz=p.z-b.z
        if(dz>=.41&&dz<=.78&&Math.abs(p.x-b.x)<=.52&&b.y>=.39&&b.y<=1.99){
          const shot=b.y<1.05?'lift':'drive'
          const socket=racket(p,shot,0,this.hand)
          const reach={x:b.x-socket.x,y:b.y-socket.y,z:b.z-socket.z}
          this.swing=this.assisted={id:'reflex',shot,lane:0,at:this.time,reach}
          this.bodySmash=false
        }
      }
      if(previous) this.contact(previous,sample)
      // Retain the terminal segment briefly so delayed capture events can resolve it.
      if(this.phase==='feed' && end) {
        this.flight.v={x:0,y:0,z:0}
        const terminal=this.history.find(item=>item.ball.y<=0)
        if(end==='net' || (terminal && this.time-terminal.time>.26)) {
          const closest=this.history.reduce((a,b)=>Math.abs(a.ball.z-this.cue.z)<Math.abs(b.ball.z-this.cue.z)?a:b)
          const socket=racket(closest.player,this.swing?.shot ?? 'drive',0,this.hand)
          this.finish(end==='net'?'net':!this.swing?'late':Math.abs(socket.y-closest.ball.y)>.4?'height':Math.abs(socket.x-closest.ball.x)>.45?'reach':this.swing.at<closest.time?'early':'late')
        }
      }
    } else if(phase==='return'){
      const p=this.flight.p
      if(this.lesson&&this.lastContact){
        this.trialPeak=Math.max(this.trialPeak,p.y)
        if(end==='in'&&p.z<0)this.trials.push({
          peak:this.trialPeak,duration:this.time-this.lastContact.at,x:p.x,depth:-p.z
        })
      }
      if(end)this.finish(end==='in'&&p.z<0?'hit':end==='net'?'net':'out')
    }
  }
}

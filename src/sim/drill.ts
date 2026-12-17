import { clamp, court, distance, Flight, gravity, mix, solve, step, type Vec } from './court'
import { values, type Levels } from './profiles'

export const strokes = ['smash','clear','drop','drive','lift','serve'] as const
export type Shot = typeof strokes[number]
export type Mode = 'defense' | 'serve' | 'practice'
export type Phase = 'countdown' | 'ready' | 'feed' | 'return' | 'recovery' | 'results'
export type Swing = { id: string; at: number; shot: Shot; lane: number; adjustment?: Vec; reach?:Vec }
const heights = { smash:2.65, clear:2.55, drop:2.4, drive:1.55, lift:.68, serve:1.05 }
const forward={lift:.94,drive:.7,serve:.75,smash:.37,clear:.37,drop:.37}
const feedHeights = [1.55, .68, 2.4, 1.55, 2.65, 2.55]
const timeOfFlight = { smash:.97, clear:1.85, drop:1.5, drive:1.1, lift:1.7, serve:1.58 }
// Local head positions before acceleration and at the end of the follow-through.
// Keep these segments linear so continuous collision detection can sweep each one.
const arcs:Record<Shot,[number[],number[]]>={
  smash:[[.61,1.97,.41],[-.36,1.05,-.65]],
  clear:[[.57,1.82,.37],[-.25,1.56,-.76]],
  drop:[[.55,1.88,.28],[.25,1.85,-.85]],
  drive:[[.89,1.4,.03],[-.28,1.44,-.84]],
  lift:[[.74,.46,-.44],[.27,1.53,-1.08]],
  serve:[[.61,.83,-.29],[.1,1.41,-.79]],
}
export function angles(shot:Shot,time:number,hand=1){
  const pitch={smash:-.22,clear:-.14,drop:-.28,drive:-.78,lift:-2.38,serve:-1.93}
  const high=shot==='smash'||shot==='clear'||shot==='drop'
  const turn=clamp(time/.19,-1,1)
  const x=pitch[shot]-turn*(high?1.09:shot==='lift'?.55:.29)
  const z=hand*turn*(shot==='drop'?.24:shot==='drive'?1.13:.57)
  const reset=clamp((Math.abs(time)-.19)/.31,0,1)
  return {x:x+(-.68-x)*reset,y:hand*.18,z:z+(-hand*.26-z)*reset}
}
export function racket(player: Vec, shot: Shot, time: number, hand = 1, adjustment?:Vec,reach?:Vec): Vec {
  const side=arcs[shot][time<0?0:1]
  const progress=clamp(Math.abs(time)/.19,0,1)
  const reset=clamp((Math.abs(time)-.19)/.31,0,1)
  const pose=(axis:keyof Vec,i:number,contact:number,rest:number,sign=1)=>{
    const delta=(adjustment?.[axis]??0)+(reach?.[axis]??0)
    return player[axis]+(sign*contact+delta)*(1-progress)+sign*(side[i]*(progress-reset)+rest*reset)
  }
  return {x:pose('x',0,.4,.55,hand),y:pose('y',1,heights[shot],1.58),z:pose('z',2,-forward[shot],-.78)}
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
  assist=true
  private assisted?:Swing
  get airTime(){return 2.2*Math.sqrt(2*this.stats.jump/gravity)}
  get jumping(){return this.time-this.jumpAt<this.airTime}
  private altitude(at:number){
    const fraction=(at-this.jumpAt)/this.airTime
    return Math.max(0,4*this.stats.jump*fraction*(1-fraction))
  }
  private approach?:{start:number;end:number;x:number;z:number}
  get canReceive(){
    if(this.phase!=='feed'||!this.assist||this.paused||this.swing)return false
    const query:Swing={id:'preview',lane:0,shot:this.jumping?'smash':'drive',at:this.time}
    return this.schedule(query,false)!==query
  }
  private schedule(input:Swing,commit=true){
    const air=this.jumping
    if(!this.assist||!this.flight||this.flight.p.y<=0){
      if(commit)this.approach=undefined
      return input
    }
    const trial=new Flight({...this.flight.p},{...this.flight.v})
    const position={...this.player},velocity={...this.velocity}
    let best=Infinity
    let result=input
    let endpoint
    const choices=new Set<Shot>(air?[input.shot==='drive'?'smash':input.shot]:[input.shot,'drive','lift','clear'])
    const horizon=air?.24:.66
    for(let at=this.time+step;at<=input.at+horizon+1e-9;at+=step){
      if(trial.advance())break
      this.move(position,velocity)
      position.y=this.altitude(at)
      if(air&&(position.y<.075||trial.p.y<2.12))continue
      for(const shot of choices){
        const socket=racket(position,shot,0,this.hand)
        const dx=trial.p.x-socket.x,dy=trial.p.y-socket.y,dz=trial.p.z-socket.z
        const lateral=Math.hypot(dx,dz)
        if(lateral>(air?.66:1.46))continue
        // Plant first, then let the shoulder and racket finish the reach.
        const stride=air?0:Math.min(.92,3.7*(at-this.time),lateral*.77)
        const f=stride/Math.max(.001,lateral)
        const x=clamp(position.x+dx*f,-court.halfWidth, court.halfWidth)
        const z=clamp(position.z+dz*f,1,6.2)
        const rx=dx-(x-position.x),rz=dz-(z-position.z)
        const horizontal=shot==='lift'?.53:shot==='drive'?.49:.34
        const factor=Math.min(1,horizontal/Math.max(.001,Math.hypot(rx,rz)))
        const reach={x:rx*factor,y:clamp(dy,air?-.29:-.32,.17),z:rz*factor}
        const gap=Math.hypot(rx-reach.x,dy-reach.y,rz-reach.z)
        const cost=gap+distance(trial.p,socket)*.17+Math.abs(dy)*.14+(input.shot===shot?0:input.shot==='drive'?.025:.19)
        if(gap>.32||cost>=best)continue
        best=cost
        const scale=Math.min(1,.12/Math.max(.0001,gap))
        const adjustment={x:(rx-reach.x)*scale,y:(dy-reach.y)*scale,z:(rz-reach.z)*scale}
        // Include the outer playable string bed in the arm target. This keeps
        // a marginal hit centered without enlarging the correction vector.
        const aim={x:rx-adjustment.x,y:dy-adjustment.y,z:rz-adjustment.z}
        result={...input,shot,at,adjustment,reach:aim}
        endpoint=air?undefined:{start:this.time,end:at,x,z}
      }
    }
    if(commit){
      this.approach=endpoint
      this.assisted=result===input?undefined:result
    }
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
    if(left>.5||left<-.24||Math.hypot(this.cue.x-this.player.x,this.cue.z-this.player.z)>1.35)return
    const height=feedHeights[(this.feedNumber-1)%feedHeights.length]
    const shot:Shot=height<1?'lift':height>2?'clear':'drive'
    const windup=left<0?.17-left*1.38:Math.max(.17,left)
    return {shot,at:this.time+windup,adjustment:undefined,reach:undefined}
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
  jump() {
    if(!this.paused && this.time-this.jumpAt >= this.airTime+this.stats.recovery){
      if(this.swing===this.assisted)this.swing=undefined
      this.approach=undefined
      this.jumpAt=this.time
    }
  }
  pause(paused: boolean) {
    this.paused=paused
    this.approach=undefined
    this.swing=undefined
    this.history=[]
    this.accumulator=0
  }
  input(swing: Swing) {
    if(this.paused || this.seen.has(swing.id) || this.time-swing.at>.45 || swing.at>this.time+.03) return
    this.seen.add(swing.id)
    if (this.mode==='serve' && this.phase==='ready' && swing.shot==='serve') {
      this.swing=swing
      this.attempts++
      this.launchReturn(racket(this.player,'serve',0,this.hand),swing)
    } else if(this.phase==='feed' && swing.shot!=='serve') {
      this.swing=this.schedule(swing)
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
    this.phase='ready'
    this.remaining=this.settings.lead
    this.flight=undefined
    this.history=[]
    this.swing=undefined
    this.seen.clear()
    this.feedback=''
    this.firstPerson=this.mode==='serve'
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    const order = [-1,0,1,0]
    const lane = this.settings.pattern==='random' ? this.seed%3-1 : this.settings.pattern==='center' ? 0 : order[this.feedNumber%order.length]
    this.cue={x:lane*this.settings.width,z:this.settings.depth?[3.65,3.05,4.1][this.feedNumber%3]:3.65}
  }
  private feed() {
    this.attempts++
    this.feedNumber++
    this.phase='feed'
    this.feedAt=this.time
    const origin={x:0,y:3.1,z:-4.6}
    const y=feedHeights[(this.feedNumber-1)%feedHeights.length]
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
      const socket=racket(mix(from.player,to.player,t),swing.shot,from.time+span*t-swing.at,this.hand,swing.adjustment,swing.reach)
      return {x:ball.x-socket.x,y:ball.y-socket.y,z:ball.z-socket.z}
    }
    // The racket path changes slope at impact and at the reach clamp.
    const cuts=[lo,...[-.19,0,.19].map(at=>(swing.at+at-from.time)/span).filter(t=>t>lo&&t<hi),hi]
    for(let i=1;i<cuts.length;i++){
      const a=offset(cuts[i-1]),b=offset(cuts[i])
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
      const magnitude=dx*dx+dy*dy+dz*dz
      const t=magnitude ? clamp(-(a.x*dx+a.y*dy+a.z*dz)/magnitude,0,1) : 0
      if(distance(mix(a,b,t),{x:0,y:0,z:0})>.29)continue
      this.response.push(Math.max(0,swing.at-this.feedAt))
      this.lanes.add(Math.sign(this.cue.x))
      this.launchReturn(mix(from.ball,to.ball,cuts[i-1]+(cuts[i]-cuts[i-1])*t),swing)
      return
    }
  }
  private launchReturn(ball: Vec,swing: Swing) {
    const lane=clamp(swing.lane,-1,1)
    const depth=swing.shot==='smash' ? clamp(6.2-(ball.y-2)*1.8,2.4,5.8) :
      swing.shot==='drop' ? 2.1 : swing.shot==='serve' ? 3.8 : 5.6
    const v=solve(ball,{x:lane*1.45,y:0,z:-depth},timeOfFlight[swing.shot])
    const gear=clamp(this.stats.power/1.06,.8,1.2)
    this.previousBall=ball
    this.flight=new Flight(ball,{x:v.x*gear,y:v.y,z:v.z*gear})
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
    this.feedback=reason
    this.phase='recovery'
    this.remaining=this.settings.rest+this.stats.recovery
    this.flight=undefined
    this.history=[]
  }
  private move(p:Vec,velocity:{x:number;z:number}){
    for(const axis of ['x','z'] as const){
      const wanted=clamp(this.target[axis],axis==='x'?-court.halfWidth:1,axis==='x'?court.halfWidth:6.2)
      const desired=clamp((wanted-p[axis])*8,-this.stats.speed,this.stats.speed)
      velocity[axis]+=clamp(desired-velocity[axis],-16*step,16*step)
      p[axis]+=velocity[axis]*step
    }
  }
  private advance() {
    if(this.phase==='results') return
    this.time+=step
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
      if(this.mode==='defense' && this.attempts>=this.settings.limit) this.phase='results'
      else this.prepare()
    }
    if(!this.flight) return
    const phase=this.phase
    const end=this.flight.advance()
    if(phase==='feed') {
      const sample={time:this.time,ball:this.flight.p,player:this.player}
      const previous=this.history.at(-1)
      this.history.push(sample)
      if(this.history.length>84) this.history.shift()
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
    } else if(phase==='return' && end) this.finish(end==='in' && this.flight.p.z<0?'hit':end==='net'?'net':'out')
  }
}

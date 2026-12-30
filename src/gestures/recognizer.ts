import type { Shot } from '../sim/drill'
import {CameraPlay,type Incoming} from './cameraPlay'
import type { Hand, PoseFrame, Point3 } from '../vision/types'

type Phase = 'idle'|'preparation'|'swing'|'contact'|'recovery'
export type GestureEvent = Readonly<{id:string;captureMs:number;power?:number;racketSpeed?:number;kind:Shot|'jump';direction:-1|0|1;phase:'contact';quality:number;source:'body'|'equipment';handedness:Hand}>
export interface GestureRecognizer {reset():void;update(frame:PoseFrame):readonly GestureEvent[]}
const good=(p:Point3|undefined)=>p && p.visibility>=.55
export class Heuristic implements GestureRecognizer {
  phase:Phase='idle'
  playing=false
  private play=new CameraPlay()
  incoming?:Incoming
  get servicePhase(){return this.play.service.phase}
  serving=false
  equipment=false
  lowImpact=false
  preset?:'smash'|'clear'|'drop'
  private start=0
  private previous?:{time:number;x:number;y:number}
  private origin={x:0,y:0}
  private readyFor?:'high'|'mid'|'low'|'serve'
  private lastRacket=-Infinity
  private neutral?:{hip:number;left:number;right:number}
  private dipped=false
  private jumped=false
  private release=false
  private swingAt=0
  reset(){
    this.play=new CameraPlay()
    this.phase='idle';this.previous=undefined;this.readyFor=undefined
    this.release=false;this.lastRacket=-Infinity;this.neutral=undefined;this.dipped=false;this.jumped=false
  }
  update(frame:PoseFrame):readonly GestureEvent[] {
    if(this.playing){
      const events=this.play.update(frame,this)
      this.phase=events.some(e=>e.kind!=='jump')?'contact':'idle'
      return events
    }
    const l=frame.landmarks
    const right=frame.handedness==='right'
    const [wrist,free,ls,rs,lh,rh,lf,rf]=[l[right?16:15],l[right?15:16],l[11],l[12],l[23],l[24],l[29],l[30]]
    const now=frame.captureMs
    if(![wrist,ls,rs,lh,rh].every(good) || (this.previous && (now<=this.previous.time||now-this.previous.time>220))){
      this.reset();return []
    }
    const cx=(ls.x+rs.x)/2,sy=(ls.y+rs.y)/2,hy=(lh.y+rh.y)/2
    const scale=Math.max(.045,Math.hypot(ls.x-rs.x,ls.y-rs.y))
    const x=(cx-wrist.x)/scale,y=(wrist.y-sy)/scale
    const current={time:now,x,y}
    const previous=this.previous
    this.previous=current
    const dt=previous?(now-previous.time)/1000:0
    const vx=previous?(x-previous.x)/dt:0,vy=previous?(y-previous.y)/dt:0
    const speed=Math.hypot(vx,vy), hip=(hy-sy)/scale
    if(frame.racket && this.phase!=='recovery')this.lastRacket=now
    const events:GestureEvent[]=[]
    const emit=(kind:GestureEvent['kind'],direction:GestureEvent['direction'],quality:number)=>{
      events.push(Object.freeze({id:frame.seq+':'+kind,captureMs:now,kind,direction,phase:'contact',quality,source:this.equipment?'equipment':'body',handedness:frame.handedness}))
    }
    if(good(lf)&&good(rf)){
      this.neutral??={hip:hy,left:lf.y,right:rf.y}
      const n=this.neutral
      const rise=(n.hip-hy)/scale
      const lift=Math.min(n.left-lf.y,n.right-rf.y)/scale
      if(rise<-.22)this.dipped=true
      if(!this.jumped&&((!this.lowImpact&&rise>.15&&lift>.12)||(this.lowImpact&&this.dipped&&rise>-.06))){
        emit('jump',0,.75);this.jumped=true;this.dipped=false
      }
      if(Math.abs(rise)<.10&&Math.abs(lift)<.09) {
        this.jumped=false
        n.hip=n.hip*.99+hy*.01;n.left=n.left*.99+lf.y*.01;n.right=n.right*.99+rf.y*.01
      }
    }
    if(this.phase==='contact')this.phase='recovery'
    if(this.phase==='recovery'){
      if(now-this.start>330 && speed<3)this.phase='idle'
      return events
    }
    if(this.phase!=='idle' && now-this.start>1050){
      this.phase='idle';this.release=false;return events
    }
    if(this.phase==='idle'){
      const freeX=good(free)?Math.abs(free.x-cx)/scale:Infinity
      const freeY=good(free)?(free.y-sy)/scale:Infinity
      this.readyFor=this.serving
        ? freeX<.72 && freeY>.22 && freeY<hip+.18 && y>hip-.12?'serve':undefined
        : y<-.31?'high':y>hip+.15?'low':Math.abs(x)>.62&&y>.17&&y<hip-.08?'mid':undefined
      if(this.readyFor && speed<4){
        this.phase='preparation';this.start=now;this.origin={x,y};this.release=false
      }
      return events
    }
    if(this.readyFor==='serve' && good(free) && (free.y-sy)/scale>hip+.18)this.release=true
    if(this.phase==='preparation'){
      if(now-this.start<65 || speed<2.5)return events
      if(this.readyFor==='serve' && (!good(free)||!this.release))return events
      this.phase='swing';this.swingAt=now
    }
    if(now-this.swingAt<25)return events
    const dx=x-this.origin.x,dy=y-this.origin.y
    let shot:Shot|undefined
    if(this.readyFor==='serve' && dy<-.26 && y>.03 && vy<-1.7)shot='serve'
    if(this.readyFor==='low' && dy<-.46 && vy<-2)shot='lift'
    if(this.readyFor==='mid' && Math.abs(dx)>.46 && Math.abs(vx)>Math.abs(vy)*1.25)shot='drive'
    if(this.readyFor==='high'){
      if(dy>.42 && vy>3.8)shot=this.preset??'smash'
      else if(y<-.03 && Math.abs(dx)>.40 && speed>2.8)shot=this.preset??'clear'
      else if(dy>.23 && vy>1.2 && vy<3.8 && now-this.swingAt>75)shot=this.preset??'drop'
    }
    if(shot && (!this.equipment || now-this.lastRacket<230)){
      emit(shot,dx<-.23?-1:dx>.23?1:0,Math.min(.98,.5+speed*.045))
      this.phase='contact';this.start=now
    }
    return events
  }
}

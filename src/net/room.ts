import {modeRequired,type PlayMode} from './directory'
import {Flight,clamp,type Vec} from '../sim/court'
import {type Duel} from '../sim/duel'
import {strokes,type Shot,type Drill} from '../sim/drill'

const vector=(v:Vec)=>v&&[v.x,v.y,v.z].every(n=>Number.isFinite(n)&&Math.abs(n)<150)
const validTarget=(p:{x:number;z:number})=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)
const phases=['ready','feed','return','results','recovery']
const state=(g:Drill)=>({p:g.player,t:g.time,phase:g.phase,hand:g.hand,cue:g.cue,flight:g.flight,swing:g.swing?.custom?undefined:g.swing,hit:g.lastContact,jump:g.takeoff})
type View=ReturnType<typeof state>
function valid(s:View){
 return s&&vector(s.p)&&Number.isFinite(s.t)&&Number.isFinite(s.jump)&&phases.includes(s.phase)&&
  validTarget(s.cue)&&Math.abs(s.cue.x)<4&&Math.abs(s.cue.z)<8&&
  (!s.flight||vector(s.flight.p)&&vector(s.flight.v)&&(s.flight.gravityScale===undefined||Number.isFinite(s.flight.gravityScale)&&s.flight.gravityScale>=.3&&s.flight.gravityScale<=1.6))&&
  (!s.swing||s.swing.custom===undefined&&strokes.includes(s.swing.shot)&&Number.isFinite(s.swing.at)&&
    (s.swing.touch===undefined||s.swing.shot==='drop'&&Number.isFinite(s.swing.touch)&&s.swing.touch>=.2&&s.swing.touch<=2.04)&&
    (!s.swing.adjustment||vector(s.swing.adjustment))&&(!s.swing.reach||vector(s.swing.reach)))&&
  (!s.hit||vector(s.hit.point)&&Number.isFinite(s.hit.at)&&strokes.includes(s.hit.shot))
}
function apply(g:Drill,s:View){
 g.previousPlayer=g.player;g.player=s.p;g.interpolation=1;g.phase=s.phase;g.time=s.t;g.swing=s.swing
 g.hand=s.hand===-1?-1:1;g.cue=s.cue;g.takeoff=s.jump
 if(s.hit?.at!==g.lastContact?.at)g.lastContact=s.hit
 if(!s.flight)g.flight=undefined
 else if(g.flight){g.flight.p=s.flight.p;g.flight.v=s.flight.v;g.flight.gravityScale=s.flight.gravityScale??1}
 else g.flight=new Flight(s.flight.p,s.flight.v,s.flight.gravityScale)
 if(s.phase==='ready')g.target={x:g.player.x,z:g.player.z}
}
export function snapshot(d:Duel,paused:boolean){
 return {kind:'state',players:d.sides.map(state),score:d.score,server:d.server,rally:d.rally,
   best:d.best,winner:d.winner,reason:d.reason,paused}
}
export function restore(d:Duel,m:ReturnType<typeof snapshot>){
 if(!Array.isArray(m.players)||m.players.length!==2||!m.players.every(valid)||
   !Array.isArray(m.score)||m.score.length!==2||!m.score.every(n=>Number.isInteger(n)&&n>=0&&n<=d.limit)||
   ![0,1].includes(m.server)||![-1,0,1].includes(m.winner)||!Number.isInteger(m.best)||!Number.isInteger(m.rally)||
   typeof m.reason!=='string'||m.reason.length>40)return false
 // FlightGuide caches by object identity. Refresh on a new contact,
 // but keep the same object between packets within one trajectory.
 if(d.rally!==m.rally)for(const g of d.sides)g.flight=undefined
 d.score=m.score;d.server=m.server;d.rally=m.rally;d.best=m.best;d.winner=m.winner;d.reason=m.reason
 m.players.forEach((s,i)=>{
  apply(d.sides[i],s)
  d.sides[i].servingNow=s.phase==='ready'&&i===d.server
 })
 return true
}
const encode=(value:RTCSessionDescription,mode:PlayMode)=>'SM1-'+btoa(JSON.stringify({...value.toJSON(),mode}))
export class Room{
 private relay?:{send:(obj:unknown)=>void;leave:()=>void}
 viewer=false
 mode?:PlayMode
 connect(role:'host'|'guest'|'viewer',limit:number,mode:PlayMode,relay:NonNullable<Room['relay']>){
  this.close()
  if(role!=='viewer'&&mode!==this.selected())return false
  this.mode=mode
  this.relay=relay
  this.host=role==='host'
  this.viewer=role==='viewer'
  this.match=this.start(limit)
  if(!this.match){this.close();return false}
  this.active=true
  this.last=performance.now()
  this.peerHand=this.match.sides[this.side].hand
  return true
 }
 private pc?:RTCPeerConnection
 private channel?:RTCDataChannel
 private frame=0
 private last=0
 private lastJump=-Infinity
 private lastInput=-Infinity
 private pendingKey?:{shot:Shot;aim:number;round:number;rally:number}
 private round=0
 private echo=0
 latency=0
 private get inputLag(){return this.latency?clamp(this.latency*.001,.025,.18):.065}
 private observe(m:{stamp?:number;echo?:number}){
  if(Number.isFinite(m.stamp))this.echo=m.stamp!
  if(!m.echo||!Number.isFinite(m.echo))return
  const sample=performance.now()-m.echo
  if(sample>=0&&sample<1500)this.latency=this.latency?this.latency*.8+sample*.2:sample
 }
 private limit=5
 private peerHand=1
 peerPaused=false
 host=false
 active=false
 get side(){return this.host||this.viewer?0:1}
 constructor(private start:(limit:number)=>Duel|undefined,private notify:(text:string)=>void,private leave:()=>void,readonly selected:()=>PlayMode){}
 private match?:Duel
 close(){
  const relay=this.relay
  this.relay=undefined;this.mode=undefined
  this.viewer=false;this.round=0;this.echo=this.latency=0
  relay?.leave()
  this.active=false;this.match=undefined
  const pc=this.pc
  this.channel=undefined;this.pc=undefined;pc?.close()
  this.peerPaused=false;this.frame=0;this.lastJump=this.lastInput=-Infinity
  this.pendingKey=undefined
 }
 private lost(){
  const playing=this.active
  this.close()
  if(playing)this.leave()
  this.notify('Đã ngắt kết nối. Tạo mã mới để chơi lại.')
 }
 private send(packet:object){
  const obj={...packet,mode:this.mode}
  if(this.relay){this.relay.send(obj);return}
  const c=this.channel
  if(c?.readyState==='open'&&c.bufferedAmount<65536)c.send(JSON.stringify(obj))
 }
 private bind(c:RTCDataChannel){
  this.channel=c
  c.onopen=()=>{
   if(this.channel!==c)return
   this.notify('Đã kết nối')
   if(this.host)this.send({kind:'begin',limit:this.limit})
  }
  c.onclose=()=>{if(this.channel===c)this.lost()}
  c.onmessage=e=>{
   if(this.channel!==c||typeof e.data!=='string'||e.data.length>12288)return
   try{
    const m=JSON.parse(e.data)
    if(m.mode!==this.mode||this.selected()!==this.mode){this.lost();return}
    if(!this.active){
     if(this.host&&m.kind==='joined'||!this.host&&m.kind==='begin'&&[5,10,15].includes(m.limit)){
      this.match=this.start(this.host?this.limit:m.limit)
      if(!this.match){this.lost();return}
      this.active=true;this.last=performance.now()
      this.peerHand=this.match.sides[this.side].hand
      if(!this.host)this.send({kind:'joined'})
     }
     return
    }
    this.receive(m)
   }catch{this.lost()}
  }
 }
 receive(packet:unknown){
   if(!this.match||!this.active)return
   try{
    const m=packet as ReturnType<typeof snapshot>&{target:{x:number;z:number};hand:number;camera:boolean;assist?:boolean;power?:number;shot:Shot|'jump';aim:number;round:number;stamp?:number;echo?:number}
    if(!this.mode||(packet as {mode?:PlayMode}).mode!==this.mode)return
    if(m.kind==='control'&&m.camera!==(this.mode==='camera'))return
    const d=this.match
    if(this.host&&m.kind==='control'&&validTarget(m.target)){
     this.observe(m)
     const g=d.sides[1]
     g.target={x:clamp(m.target.x,-2.58,2.58),z:clamp(m.target.z,1,6.2)}
     if(g.phase==='ready')g.hand=m.hand===-1?-1:1
     g.cameraControl=m.camera===true;g.assist=m.assist!==false
     this.peerPaused=!!m.paused
     this.last=performance.now()
    }else if(this.host&&m.kind==='hit'&&(m.shot==='jump'||strokes.includes(m.shot))&&Number.isFinite(m.aim)&&
      !this.peerPaused&&!d.sides[0].paused&&m.round===d.score[0]+d.score[1]&&m.rally===d.rally){
     // Coalesce keyboard revisions until the next simulation frame.
     // A camera echo or repeated jump still uses the original debounce.
     if(this.mode==='keyboard'&&m.shot!=='jump'&&d.sides[1].phase==='feed'){
      if(m.shot==='serve')return
      if(!d.sides[1].swing)d.command(1,m.shot,m.aim,this.inputLag)
      else this.pendingKey={shot:m.shot,aim:m.aim,round:m.round,rally:m.rally}
      return
     }
     const now=performance.now()
     if(now-(m.shot==='jump'?this.lastJump:this.lastInput)<=65)return
     if(m.shot==='jump')this.lastJump=now
     else this.lastInput=now
     const power=d.sides[1].cameraControl&&Number.isFinite(m.power)?clamp(m.power!,.9,1.1):1
     const depth='depth' in m&&typeof m.depth==='number'?m.depth:0
     d.command(1,m.shot,m.aim,this.inputLag,depth,power)
    }else if(!this.host&&m.kind==='state'&&restore(d,m)){
     if(!this.viewer)this.observe(m)
     this.round=d.score[0]+d.score[1];this.peerPaused=!!m.paused;this.last=performance.now()
    }
   }catch{this.lost()}
 }
 hit(shot:Shot|'jump',aim:number,depth=0,power=1){
  if(this.viewer)return
  this.send({kind:'hit',shot,aim,depth,power,round:this.round,rally:this.match?.rally})
 }
 sync(now:number,paused:boolean){
  const d=this.match
  const pending=this.pendingKey
  this.pendingKey=undefined
  if(pending&&d&&this.host&&!paused&&!this.peerPaused&&d.rally===pending.rally&&
     d.score[0]+d.score[1]===pending.round&&d.sides[1].phase==='feed')
   d.command(1,pending.shot,pending.aim,this.inputLag)
  if(!d||now-this.frame<30)return
  this.frame=now
  if(now-this.last>12000){this.lost();return}
  if(now-this.last>1600)this.peerPaused=true
  if(this.viewer)return
  const g=d.sides[1]
  const packet=this.host?snapshot(d,paused||!!this.relay&&this.peerPaused):{kind:'control',target:g.target,paused,hand:this.peerHand,camera:g.cameraControl,assist:g.assist}
  this.send({...packet,stamp:performance.now(),echo:this.echo})
 }
 async signal(code:string,limit:number){
  if(code.length>32000)throw Error('Mã quá dài')
  const remote=code?JSON.parse(atob(code.replace(/^SM1-/,''))):null
  if(remote&&(!['offer','answer'].includes(remote.type)||typeof remote.sdp!=='string'))throw Error('Mã không hợp lệ')
  if(remote&&remote.mode!==this.selected()){
   if(remote.mode!=='camera'&&remote.mode!=='keyboard')throw Error('Mã cũ. Hãy tạo phòng mới.')
   throw Error(modeRequired(remote.mode))
  }
  if(remote?.type==='answer'){
   if(this.mode!==this.selected())throw Error('Đã đổi chế độ. Hãy tạo phòng mới.')
   if(!this.host||!this.pc)throw Error('Cần tạo phòng trước')
   await this.pc.setRemoteDescription(remote)
   return ''
  }
  this.close()
  this.mode=this.selected();this.host=!remote;this.limit=limit
  const local=['localhost','127.0.0.1'].includes(location.hostname)
  const pc=new RTCPeerConnection({iceServers:local?[]:[{urls:'stun:stun.l.google.com:19302'}]})
  this.pc=pc
  pc.onconnectionstatechange=()=>{
   if(this.pc===pc&&pc.connectionState==='failed')this.lost()
  }
  if(this.host)this.bind(pc.createDataChannel('singles'))
  else{
   pc.ondatachannel=e=>{if(pc===this.pc&&!this.channel)this.bind(e.channel)}
   await pc.setRemoteDescription(remote)
  }
  await pc.setLocalDescription(this.host?await pc.createOffer():await pc.createAnswer())
  if(pc.iceGatheringState!=='complete')await new Promise<void>(resolve=>{
   const done=()=>{clearTimeout(timer);resolve()}
   const timer=setTimeout(done,4400)
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')done()}
  })
  return pc===this.pc&&pc.localDescription?encode(pc.localDescription,this.mode):''
 }
}


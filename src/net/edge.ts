// Only gameplay packets bypass the lobby. A blocked or stalled ICE path falls back to WSS.
export const cloud=import.meta.env.VITE_PAGES==='1'?(import.meta.env.VITE_LIVE_URL||''):''
type Packet={kind:string;mode?:string;role?:string;score?:number[];winner?:number;count?:number;signal?:RTCSessionDescriptionInit&RTCIceCandidateInit}
export class EdgeRoom{
 private ws:WebSocket
 private pc?:RTCPeerConnection
 private link?:RTCDataChannel
 private host=false
 private viewers=0
 private score=''
 private last=0
 private seen=0
 private timer=0
 private candidate:RTCIceCandidateInit[]=[]
 onopen=()=>{}
 onclose=()=>{}
 onmessage:(e:{data:string})=>void=()=>{}
 get readyState(){return this.ws.readyState}
 get bufferedAmount(){return this.ws.bufferedAmount}
 get direct(){return this.link?.readyState==='open'&&performance.now()-this.seen<1700}
 constructor(){
  this.ws=new WebSocket(cloud.replace(/^http/,'ws')+'/live')
  this.ws.onopen=()=>this.onopen()
  this.ws.onclose=()=>{this.reset();this.onclose()}
  this.ws.onmessage=e=>{
   const m=JSON.parse(e.data) as Packet
   if(m.kind==='begin'){
    this.reset()
    if(m.role!=='viewer')this.start(m.role==='host')
   }else if(m.kind==='presence')this.viewers=m.count||0
   else if(m.kind==='ended')this.reset()
   else if(m.kind==='rtc'){void this.signal(m.signal);return}
   this.onmessage(e)
  }
 }
 private reset(){
  clearInterval(this.timer)
  this.link?.close();this.pc?.close();this.pc=undefined;this.link=undefined
  this.candidate=[];this.score='';this.viewers=0;this.last=this.seen=0
 }
 close(){this.reset();this.ws.close()}
 private start(host:boolean){
  if(typeof RTCPeerConnection==='undefined')return
  this.host=host
  try{
   const pc=this.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
   const emit=(signal:unknown)=>{
    if(this.pc===pc&&this.readyState===1)this.ws.send(JSON.stringify({kind:'rtc',signal}))
   }
   pc.onicecandidate=e=>{if(e.candidate)emit(e.candidate)}
   const link=this.link=pc.createDataChannel('court',{negotiated:true,id:0})
   link.onopen=()=>{
    if(this.pc!==pc)return
    this.seen=performance.now()
    this.timer=window.setInterval(()=>{
     if(link.readyState==='open'&&link.bufferedAmount<65536)link.send('ping')
    },650)
   }
   link.onmessage=e=>{
    if(this.pc!==pc||typeof e.data!=='string'||e.data.length>12288)return
    this.seen=performance.now()
    if(e.data==='ping')return
    try{
     const m=JSON.parse(e.data)
     if(host?['hit','control'].includes(m.kind):m.kind==='state')this.onmessage(e)
    }catch{/* discard invalid peer data */}
   }
   if(host)void pc.setLocalDescription().then(()=>emit(pc.localDescription)).catch(()=>pc.close())
  }catch{this.reset()}
 }
 private async signal(s:Packet['signal']){
  const pc=this.pc
  if(!pc||!s)return
  try{
   if(s.candidate){
    if(pc.remoteDescription)await pc.addIceCandidate(s)
    else this.candidate.push(s)
   }else if(s.type===(this.host?'answer':'offer')){
    await pc.setRemoteDescription(s)
    if(this.pc!==pc)return
    for(const c of this.candidate.splice(0))await pc.addIceCandidate(c)
    if(!this.host){
     await pc.setLocalDescription()
     if(this.pc===pc)this.ws.send(JSON.stringify({kind:'rtc',signal:pc.localDescription}))
    }
   }
  }catch{pc.close()}
 }
 send(raw:string){
  const m=JSON.parse(raw) as Packet
  if(m.kind==='leave')this.reset()
  if(!['state','control','hit'].includes(m.kind)){this.ws.send(raw);return}
  const now=performance.now()
  if(this.direct&&this.link&&this.link.bufferedAmount<65536){
   this.link.send(raw)
   if(m.kind!=='state')return
   const score=String(m.score)+':'+m.winner
   if(score!==this.score){
    this.score=score
    this.ws.send(JSON.stringify({kind:'score',score:m.score,winner:m.winner,mode:m.mode}))
   }
   if(!this.viewers||now-this.last<80)return
   this.last=now
   this.ws.send(JSON.stringify({...m,onlyViewers:true}))
  }else if(m.kind==='hit'||now-this.last>=45){
   this.last=now
   this.ws.send(raw)
  }
 }
}

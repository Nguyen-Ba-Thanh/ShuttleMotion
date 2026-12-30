import Peer,{type DataConnection} from 'peerjs'
import {listing,openCourt,modeRequired,modeLabel,type PlayMode,type Listing} from './directory'

// Only public room cards go through the elected directory browser. Game data
// channels connect straight to the host, even when the directory disappears.
const prefix='sm-nguyenbathanh-v2-'
const directoryId=prefix+'directory'
const config={host:'0.peerjs.com',port:443,secure:true,debug:0,
 config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}}
const options={serialization:'json',reliable:true}
type Packet={kind:string;mode?:PlayMode;code?:string;text?:string;world?:number;limit?:number;role?:string;count?:number;score?:number[];winner?:number;name?:string}
function transmit(c:DataConnection|undefined,m:unknown){
 if(c?.open&&c.dataChannel.bufferedAmount<65536)void c.send(m)
}
function validMessage(m:unknown):m is Packet{
 return !!m&&typeof m==='object'&&typeof (m as Packet).kind==='string'&&JSON.stringify(m).length<12288
}
function message(m:Packet){
 if(typeof m.text!=='string'||!m.text.trim())return
 if(m.kind==='emoji'&&!['👏','🔥','❤️','😮','🏸'].includes(m.text))return
 return m.text.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,160)
}

export class PagesRoom{
 readyState=0
 bufferedAmount=0
 onopen=()=>{}
 onclose=()=>{}
 onmessage=(_event:{data:string})=>{void _event}
 private code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
 private peer=new Peer(prefix+this.code,config)
 private leader?:Peer
 private directory?:DataConnection
 private cards=new Map<DataConnection,Listing>()
 private available:Listing[]=[]
 private room?:Listing
 private host?:DataConnection
 private guest?:DataConnection
 private viewers=new Set<DataConnection>()
 private connected=false
 private serial=0
 private finished=false
 private retry=0
 private joining=0
 private pulse=0
 private opened=false
 constructor(){
  this.peer.on('open',()=>{
   this.readyState=1
   if(this.opened)return
   this.opened=true;this.onopen()
   this.elect()
   this.pulse=window.setInterval(()=>this.publish(),2500)
  })
  this.peer.on('connection',c=>this.incoming(c))
  this.peer.on('disconnected',()=>{
   if(this.opened&&!this.peer.destroyed)window.setTimeout(()=>{
    if(this.peer.disconnected&&!this.peer.destroyed)this.peer.reconnect()
   },1800)
  })
  this.peer.on('error',e=>{
   if(!this.opened||this.peer.destroyed)this.close()
   else if(e.type==='peer-unavailable'&&this.host&&!this.connected&&e.message.includes(this.host.peer))this.fail('Không tìm thấy mã phòng.')
  })
  window.setTimeout(()=>{if(!this.opened)this.close()},12000)
 }
 private emit(m:unknown){
  queueMicrotask(()=>{if(this.readyState===1)this.onmessage({data:JSON.stringify(m)})})
 }
 private fail(text:string){
  this.leave()
  this.emit({kind:'error',text})
 }
 private elect(){
  if(this.readyState!==1)return
  const p=new Peer(directoryId,config)
  this.leader=p
  p.on('open',()=>this.findDirectory())
  p.on('connection',c=>{
   if(!c.peer.startsWith(prefix)||this.cards.size>=64){c.close();return}
   let last=0
   c.on('data',data=>{
    if(Date.now()-last<120)return
    last=Date.now()
    if(listing(data)&&prefix+data.code===c.peer)this.cards.set(c,data)
    else this.cards.delete(c)
    transmit(c,[...this.cards.values()])
   })
   c.on('close',()=>this.cards.delete(c))
   c.on('error',()=>{this.cards.delete(c);c.close()})
  })
  p.on('error',e=>{
   if(e.type==='unavailable-id'){
    this.leader=undefined;p.destroy();this.findDirectory()
   }
  })
  p.on('disconnected',()=>{if(!p.destroyed&&this.leader===p)p.destroy()})
  window.clearTimeout(this.retry)
  this.retry=window.setTimeout(()=>this.retryDirectory(),11000)
 }
 private retryDirectory(){
  if(this.directory?.open||this.readyState!==1)return
  this.leader?.destroy();this.leader=undefined
  const c=this.directory;this.directory=undefined;c?.close()
  window.clearTimeout(this.retry)
  this.retry=window.setTimeout(()=>this.elect(),1500+Math.random()*2200)
 }
 private findDirectory(){
  if(this.readyState!==1||this.peer.disconnected)return
  const c=this.peer.connect(directoryId,options)
  this.directory=c
  c.on('open',()=>{if(this.directory===c)this.publish()})
  c.on('data',data=>{
   if(!Array.isArray(data)||this.directory!==c)return
   this.available=data.slice(0,64).filter(listing).filter(r=>r.code!==this.code)
   this.emit({kind:'list',rooms:this.available})
  })
  c.on('close',()=>{if(this.directory===c)this.retryDirectory()})
  c.on('error',()=>{if(this.directory===c){this.directory=undefined;this.retryDirectory()}})
 }
 private publish(){transmit(this.directory,this.finished?{}:this.room??{})}
 private all(m:unknown){
  this.emit(m);transmit(this.guest,m)
  this.viewers.forEach(c=>transmit(c,m))
 }
 private presence(){
  if(!this.room)return
  this.room.count=this.viewers.size
  this.all({kind:'presence',count:this.room.count})
  this.publish()
 }
 private end(text:string){
  if(!this.connected)return
  this.leave();this.emit({kind:'ended',text})
 }
 private incoming(c:DataConnection){
  let name='',quota=0,epoch=Date.now()
  const last={chat:0,emoji:0}
  const reject=(text:string)=>{
   transmit(c,{kind:'error',text});window.setTimeout(()=>c.close(),250)
  }
  window.setTimeout(()=>{if(!name)c.close()},8000)
  c.on('data',data=>{
   if(Date.now()-epoch>=1000){epoch=Date.now();quota=0}
   if(!validMessage(data)||++quota>80){c.close();return}
   const r=this.room
   if(!r||this.finished&&!name){reject('Phòng đã đóng.');return}
   if(!name){
    if(data.kind==='join'&&data.mode!==r.mode){reject(modeRequired(r.mode));return}
    if(data.kind==='join'&&!this.guest){
     name='Khách';this.guest=c;this.connected=true;r.playing=true
     transmit(c,{kind:'begin',role:'guest',...r})
     this.emit({kind:'begin',role:'host',...r})
    }else if(data.kind==='watch'&&this.guest&&this.viewers.size<12){
     name='Khán giả '+ ++this.serial;this.viewers.add(c)
     transmit(c,{kind:'begin',role:'viewer',...r})
    }else{reject(this.guest?'Phòng đã đủ người. Chọn Xem để cổ vũ.':'Trận chưa bắt đầu.');return}
    this.presence();return
   }
   if(c!==this.guest&&!this.viewers.has(c))return
   if(c===this.guest&&(data.kind==='control'||data.kind==='hit'))this.emit(data)
   else if(data.kind==='chat'||data.kind==='emoji'){
    const text=message(data)
    if(text&&Date.now()-last[data.kind]>700){
     last[data.kind]=Date.now()
     this.all({kind:data.kind,text,name})
    }else if(text)transmit(c,{kind:'chat',name:'Sân',text:'Chờ một chút trước khi gửi tiếp.'})
   }
  })
  const drop=()=>{
   if(c===this.guest)this.end('Đối thủ đã rời sân.')
   else if(this.viewers.delete(c))this.presence()
  }
  c.on('close',drop);c.on('error',drop)
 }
 private join(code:string,watch:boolean,mode:PlayMode){
  if(!/^\d{6}$/.test(code)||code===this.code){this.fail('Kiểm tra mã sáu số của bạn chơi.');return}
  const c=this.peer.connect(prefix+code,options)
  this.host=c
  this.joining=window.setTimeout(()=>{if(c===this.host&&!this.connected)this.fail('Không kết nối được. Kiểm tra mã hoặc thử mạng khác.')},13000)
  c.on('open',()=>transmit(c,{kind:watch?'watch':'join',mode}))
  c.on('data',m=>{
   if(c!==this.host||!validMessage(m))return
   if(!this.connected){
    if(m.kind==='error'){this.fail(String(m.text).slice(0,100));return}
    if(m.kind!=='begin'||m.code!==code||m.role!==(watch?'viewer':'guest')||!listing(m))return
    if(!watch&&m.mode!==mode){this.fail(modeRequired(m.mode));return}
    clearTimeout(this.joining);this.connected=true;this.emit(m);return
   }
   if(m.kind==='state'||m.kind==='presence'&&Number.isInteger(m.count)&&m.count!>=0&&m.count!<=12)this.emit(m)
   if((m.kind==='chat'||m.kind==='emoji')&&message(m)&&typeof m.name==='string')this.emit({kind:m.kind,name:m.name.slice(0,24),text:message(m)})
  })
  const drop=()=>{
   if(c!==this.host)return
   if(this.connected)this.end('Chủ sân đã rời phòng.')
   else this.fail('Chưa kết nối được với chủ sân.')
  }
  c.on('close',drop);c.on('error',drop)
 }
 send(raw:string){
  const m=JSON.parse(raw) as Packet
  switch(m.kind){
   case 'list':this.publish();this.emit({kind:'list',rooms:this.available});break
   case 'create':
    if(m.mode!=='camera'&&m.mode!=='keyboard'){this.fail('Chọn chế độ điều khiển.');return}
    this.room={mode:m.mode,world:m.world!,limit:m.limit!,code:this.code,playing:false,count:0,score:[0,0]}
    this.publish();this.emit({kind:'waiting',code:this.code,mode:m.mode});break
   case 'random':{
    const r=openCourt(this.available,this.code,m.mode!)
    if(r)this.join(r.code,false,m.mode!)
    else this.emit({kind:'error',text:'Chưa có phòng '+modeLabel(m.mode!)+' trống. Hãy tạo phòng hoặc thử lại sau.'})
    break
   }
   case 'join':case 'watch':this.join(m.code!,m.kind==='watch',m.mode!);break
   case 'leave':this.leave();break
   case 'state':
    if(this.room&&m.score){
     this.room.score=m.score;this.finished=m.winner!==-1
     transmit(this.guest,m);this.viewers.forEach(c=>transmit(c,m))
    }
    break
   case 'hit':case 'control':transmit(this.host,m);break
   case 'chat':case 'emoji':
    if(this.host)transmit(this.host,m)
    else if(this.room&&message(m))this.all({kind:m.kind,text:message(m),name:'Chủ sân'})
    break
  }
 }
 private leave(){
  clearTimeout(this.joining)
  const old=[this.host,this.guest,...this.viewers]
  this.connected=this.finished=false
  this.host=this.guest=this.room=undefined;this.viewers.clear()
  old.forEach(c=>c?.close());this.publish()
 }
 close(){
  if(this.readyState===3)return
  this.readyState=3
  clearInterval(this.pulse);clearTimeout(this.retry)
  this.leave();this.leader?.destroy();this.peer.destroy();this.onclose()
 }
}

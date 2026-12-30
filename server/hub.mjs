import {WebSocketServer} from 'ws'
import {randomInt} from 'node:crypto'
import {openStats} from './stats.mjs'

const emojis=['👏','🔥','❤️','😮','🏸']
function send(ws,m){
 if(ws.readyState===1&&ws.bufferedAmount<128*1024)ws.send(JSON.stringify(m))
}
const members=r=>[r.host,r.guest,...r.watchers].filter(Boolean)
const broadcast=(r,m)=>members(r).forEach(ws=>send(ws,m))
const presence=r=>broadcast(r,{kind:'presence',count:r.watchers.size})
const begin=(r,role)=>({kind:'begin',role,mode:r.mode,limit:r.limit,code:r.code,world:r.world})
const error=(ws,text)=>send(ws,{kind:'error',text})
export function attach(server,path){
 const stats=openStats(path)
 const wss=new WebSocketServer({noServer:true,maxPayload:12288,perMessageDeflate:false})
 const rooms=new Map()
 function upgrade(req,socket,head){
  if(req.url!=='/live')return
  const origin=req.headers.origin
  if(!['http://'+req.headers.host,'https://'+req.headers.host].includes(origin)||wss.clients.size>=160){
   socket.destroy();return
  }
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws))
 }
 server.on('upgrade',upgrade)
 function leave(ws){
  const r=ws.room
  if(!r)return
  ws.room=null
  if(r.watchers.delete(ws)){presence(r);return}
  rooms.delete(r.code)
  for(const other of members(r)){
   other.room=null
   if(other!==ws)send(other,{kind:'ended',text:'Một tay vợt đã rời sân. Phòng đã đóng.'})
  }
 }
 function dispatch(ws,m){
  const now=Date.now()
  if(!m||typeof m.kind!=='string')return
  if(m.kind==='usage'){
   if(now-(ws.usage||0)<500)return
   ws.usage=now
   if(stats.record(m))send(ws,{kind:'saved',rating:m.rating})
   return
  }
  const r=ws.room
  if(m.kind==='leave'){leave(ws);return}
  if(!r){
   if(m.kind==='list'){
    if(now-(ws.list||0)<600)return
    ws.list=now
    const list=[...rooms.values()].filter(x=>!x.done).map(x=>({
     code:x.code,mode:x.mode,limit:x.limit,world:x.world,playing:!!x.guest,count:x.watchers.size,score:x.score
    }))
    send(ws,{kind:'list',rooms:list});return
   }
   if(['create','join','random'].includes(m.kind)&&!['camera','keyboard'].includes(m.mode))return error(ws,'Chọn chế độ điều khiển và cập nhật game.')
   if(m.kind==='create'&&[5,10,15].includes(m.limit)&&Number.isInteger(m.world)&&m.world>=0&&m.world<=5){
    let code
    do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
    ws.room={code,mode:m.mode,host:ws,limit:m.limit,world:m.world,watchers:new Set(),serial:0,score:[0,0],created:now}
    rooms.set(code,ws.room)
    send(ws,{kind:'waiting',mode:m.mode,code});return
   }
   if(!['join','random','watch'].includes(m.kind))return
   const waiting=[...rooms.values()].filter(x=>!x.guest&&x.mode===m.mode)
   const x=m.kind==='random'?(waiting.length?waiting[randomInt(waiting.length)]:null):rooms.get(m.code)
   if(!x||x.done)return error(ws,m.kind==='random'?'Chưa có phòng '+(m.mode==='camera'?'Camera':'Bàn phím')+' trống. Hãy tạo phòng mới.':'Không tìm thấy phòng đang mở.')
   if(m.kind==='watch'){
    if(!x.guest)return error(ws,'Đang đợi đối thủ. Hãy xem khi trận bắt đầu.')
    if(x.watchers.size>=12)return error(ws,'Khán đài đã đầy.')
    x.watchers.add(ws);ws.room=x;ws.number=++x.serial
    send(ws,begin(x,'viewer'));presence(x);return
   }
   if(x.mode!==m.mode)return error(ws,'Phòng chỉ dùng '+(x.mode==='camera'?'camera':'bàn phím')+'. Hãy đổi trong Thiết lập sân.')
   if(x.guest)return error(ws,'Đủ hai tay vợt. Bạn có thể chọn Xem.')
   ws.room=x;x.guest=ws
   send(x.host,begin(x,'host'));send(ws,begin(x,'guest'));presence(x)
   return
  }
  if(!r.guest)return
  if(['state','control','hit'].includes(m.kind)&&m.mode!==r.mode)return
  if(m.kind==='control'&&m.camera!==(r.mode==='camera'))return
  if(ws===r.host&&m.kind==='state'){
   if(!Array.isArray(m.score)||m.score.length!==2||!m.score.every(n=>Number.isInteger(n)&&n>=0&&n<=r.limit))return
   r.score=m.score;r.done=m.winner===0||m.winner===1
   send(r.guest,m)
   for(const viewer of r.watchers)send(viewer,m)
  }else if(ws===r.guest&&(m.kind==='hit'||m.kind==='control'))send(r.host,m)
  else if(m.kind==='chat'||m.kind==='emoji'){
   ws.spoke??={chat:0,emoji:0}
   if(now-ws.spoke[m.kind]<750)return error(ws,'Chờ một chút trước khi gửi tiếp.')
   if(typeof m.text!=='string'||(m.kind==='emoji'&&!emojis.includes(m.text)))return
   const text=m.text.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,160)
   if(!text)return
   ws.spoke[m.kind]=now
   const name=ws===r.host?'Chủ sân':ws===r.guest?'Khách':'Khán giả '+ws.number
   broadcast(r,{kind:m.kind,text,name})
  }
 }
 wss.on('connection',ws=>{
  ws.alive=true
  ws.on('pong',()=>ws.alive=true)
  ws.on('close',()=>leave(ws))
  ws.on('error',()=>ws.terminate())
  let quota=95,last=Date.now()
  ws.on('message',(data,binary)=>{
   const now=Date.now()
   quota=Math.min(95,quota+(now-last)*.065)-1;last=now
   if(binary||quota<0)return ws.close(1008)
   let m
   try{m=JSON.parse(data.toString())}catch{return ws.close(1007)}
   try{dispatch(ws,m)}catch{ws.close(1011)}
  })
 })
 const timer=setInterval(()=>{
  for(const ws of wss.clients){
   if(!ws.alive||ws.room&&!ws.room.guest&&Date.now()-ws.room.created>900000){ws.terminate();continue}
   ws.alive=false;ws.ping()
  }
 },20000)
 function close(){
  if(!server.listeners('upgrade').includes(upgrade))return
  clearInterval(timer);server.off('upgrade',upgrade)
  for(const ws of wss.clients)ws.terminate()
  wss.close();stats.db.close()
 }
 server.once('close',close)
 return {close}
}

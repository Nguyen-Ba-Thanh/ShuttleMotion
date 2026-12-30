const emojis=['👏','🔥','❤️','😮','🏸']
function send(ws,m){
 if(ws.readyState===1)ws.send(JSON.stringify(m))
}
const members=r=>[r.host,r.guest,...r.watchers].filter(Boolean)
const broadcast=(r,m)=>members(r).forEach(ws=>send(ws,m))
const presence=r=>broadcast(r,{kind:'presence',count:r.watchers.size})
const begin=(r,role)=>({kind:'begin',role,mode:r.mode,limit:r.limit,code:r.code,world:r.world,match:r.match})
const error=(ws,text)=>send(ws,{kind:'error',text})
 function leave(ws){
  const rooms=ws.rooms
  const r=ws.room
  if(!r)return
  ws.room=null;if(ws.readyState===1)save(ws)
  if(r.watchers.delete(ws)){presence(r);return}
  rooms.delete(r.code)
  for(const other of members(r)){
   other.room=null;if(other.readyState===1)save(other)
   if(other!==ws)send(other,{kind:'ended',text:'Một tay vợt đã rời sân. Phòng đã đóng.'})
  }
 }
 function dispatch(ws,m){
  const rooms=ws.rooms
  const now=Date.now()
  if(!m||typeof m.kind!=='string')return
  const r=ws.room
  if(m.kind==='leave'){leave(ws);return}
  if(!r){
   for(const room of rooms.values()){
    if(!room.guest&&now-room.created>900000){
     const owner=room.host
     leave(owner)
     owner.close(1000,'Room expired')
    }
   }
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
    ws.signals=0;ws.room={code,mode:m.mode,host:ws,limit:m.limit,world:m.world,watchers:new Set(),serial:0,score:[0,0],created:now}
    rooms.set(code,ws.room);save(ws)
    send(ws,{kind:'waiting',mode:m.mode,code});return
   }
   if(!['join','random','watch'].includes(m.kind))return
   const waiting=[...rooms.values()].filter(x=>!x.guest&&x.mode===m.mode)
   const x=m.kind==='random'?(waiting.length?waiting[randomInt(waiting.length)]:null):rooms.get(m.code)
   if(!x||x.done)return error(ws,m.kind==='random'?'Chưa có phòng '+(m.mode==='camera'?'Camera':'Bàn phím')+' trống. Hãy tạo phòng mới.':'Không tìm thấy phòng đang mở.')
   if(m.kind==='watch'){
    if(!x.guest)return error(ws,'Đang đợi đối thủ. Hãy xem khi trận bắt đầu.')
    if(x.watchers.size>=12)return error(ws,'Khán đài đã đầy.')
    x.watchers.add(ws);ws.room=x;ws.number=++x.serial;save(ws)
    send(ws,begin(x,'viewer'));presence(x);return
   }
   if(x.mode!==m.mode)return error(ws,'Phòng chỉ dùng '+(x.mode==='camera'?'camera':'bàn phím')+'. Hãy đổi trong Thiết lập sân.')
   if(x.guest)return error(ws,'Đủ hai tay vợt. Bạn có thể chọn Xem.')
   ws.signals=0;ws.room=x;x.guest=ws;x.match=crypto.randomUUID();save(ws);save(x.host)
   send(x.host,begin(x,'host'));send(ws,begin(x,'guest'));presence(x)
   return
  }
  if(!r.guest)return
  if(m.kind==='rtc'&&(ws===r.host||ws===r.guest)){
   if(++ws.signals>80)return
   send(ws===r.host?r.guest:r.host,{kind:'rtc',signal:m.signal})
   return
  }
  if(['state','control','hit'].includes(m.kind)&&m.mode!==r.mode)return
  if(m.kind==='control'&&m.camera!==(r.mode==='camera'))return
  if(ws===r.host&&['state','score'].includes(m.kind)){
   if(!Array.isArray(m.score)||m.score.length!==2||!m.score.every(n=>Number.isInteger(n)&&n>=0&&n<=r.limit))return
   const done=m.winner===0||m.winner===1
   const changed=done!==r.done||String(r.score)!==String(m.score)
   r.score=m.score;r.done=done
   if(changed)save(r.host)
   if(m.kind==='score')return
   if(!m.onlyViewers)send(r.guest,m)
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

function randomInt(min,max){
 if(max===undefined){max=min;min=0}
 return min+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*(max-min))
}
function save(ws){
 const r=ws.room
 ws.serializeAttachment(!r?null:ws===r.host?
  {role:'host',code:r.code,mode:r.mode,world:r.world,limit:r.limit,score:r.score,done:r.done,match:r.match,created:r.created}:
  {role:r.guest===ws?'guest':'viewer',code:r.code,number:ws.number})
}
export class Lobby{
 constructor(ctx){
  this.ctx=ctx
  this.rooms=new Map()
  const sockets=ctx.getWebSockets()
  for(const ws of sockets){
   ws.rooms=this.rooms;ws.signals=0
   const r=ws.deserializeAttachment()
   if(r?.role==='host'){
    ws.room={...r,host:ws,watchers:new Set(),serial:0}
    this.rooms.set(r.code,ws.room)
   }
  }
  for(const ws of sockets){
   const a=ws.deserializeAttachment()
   if(!a||a.role==='host')continue
   const r=this.rooms.get(a.code)
   if(!r){ws.close(1000);continue}
   ws.room=r
   if(a.role==='guest')r.guest=ws
   else{ws.number=a.number;r.serial=Math.max(r.serial,ws.number);r.watchers.add(ws)}
  }
 }
 fetch(){
  if(this.ctx.getWebSockets().length>=160)return new Response('Busy',{status:503})
  const [client,ws]=Object.values(new WebSocketPair())
  this.ctx.acceptWebSocket(ws)
  ws.rooms=this.rooms;ws.signals=0
  return new Response(null,{status:101,webSocket:client})
 }
 webSocketMessage(ws,data){
  const now=Date.now()
  ws.budget=Math.min(95,(ws.budget??95)+(now-(ws.last??now))*.055)-1
  ws.last=now
  if(typeof data!=='string'||data.length>12288||ws.budget<0){ws.close(1008);return}
  try{dispatch(ws,JSON.parse(data))}catch{ws.close(1007)}
 }
 webSocketClose(ws){leave(ws)}
 webSocketError(ws){leave(ws)}
}

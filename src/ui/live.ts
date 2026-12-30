import type {Room} from '../net/room'
import {usage} from './usage'
import {modeLabel,modeRequired,type Listing} from '../net/directory'
import {EdgeRoom,cloud} from '../net/edge'
import {PagesRoom} from '../net/pages'
const pages=import.meta.env.VITE_PAGES==='1'

const el=(id:string)=>document.getElementById(id)!
const field=(id:string)=>el(id) as HTMLInputElement
const venues=['Rừng xuân','Rừng hè','Rừng thu','Rừng đông','Vịnh xanh','Nhà thi đấu']

export function openClub(room:Room,allowed:()=>boolean,exit:()=>void,spectators:(count:number,cheer:boolean)=>void){
 const dialog=el('club') as HTMLDialogElement
 const chat=el('chatPane'),social=el('social'),messages=el('messages')
 let socket:WebSocket|PagesRoom|EdgeRoom|undefined
 if(cloud){
  el('club').querySelector('.clubNote')!.textContent='Phòng công khai · Kết nối trực tiếp khi có thể, qua Cloudflare khi cần. Đối thủ có thể thấy IP của bạn. Camera xử lý trên máy.'
  el('openLive').title='Phòng trực tuyến · Cloudflare'
 }else if(pages){
  el('club').querySelector('.clubNote')!.textContent='Phòng công khai · PeerJS hỗ trợ kết nối. Người cùng mạng ngang hàng có thể thấy IP của nhau. Camera xử lý trên máy.'
  el('openLive').title='Kết nối WebRTC qua PeerJS · Các máy cùng phòng có thể biết IP của nhau.'
 }
 let waiting=false,joining=false,count=0,timer=0
 let retry=0
 let pending:(()=>void)|undefined
 const status=(text:string)=>el('clubStatus').textContent=text
 function displayMode(){
  const mode=room.selected()
  el('clubMode').textContent='Bạn đang dùng · '+modeLabel(mode)
  el('randomCourt').textContent='⇄  Ghép ngẫu nhiên · '+modeLabel(mode)
  el('createCourt').textContent='+ Tạo phòng '+modeLabel(mode)
  el('switchMode').textContent=mode==='camera'?'Dùng bàn phím':'Bật camera'
  field('switchMode').disabled=waiting||joining
 }
 el('switchMode').onclick=()=>{
  if(waiting||joining)return
  dialog.close()
  el(room.selected()==='camera'?'chooseKeys':'chooseCamera').click()
 }
 const send=(packet:unknown)=>{
  if(socket?.readyState!==WebSocket.OPEN||socket.bufferedAmount>65536)return false
  socket.send(JSON.stringify(packet))
  return true
 }
 function reset(){
  waiting=joining=false;displayMode()
  el('waitingCourt').hidden=true
  el('findCourts').hidden=false
  social.hidden=true
  document.body.classList.remove('watching')
  field('world').disabled=false
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-place]'))b.disabled=false
  count=0;spectators(0,false)
  messages.replaceChildren()
  field('message').value=''
  el('chatToast').hidden=true
 }
 function leave(){
  send({kind:'leave'})
  reset()
 }
 function toggle(show:boolean){
  chat.hidden=!show
  el('toggleChat').setAttribute('aria-expanded',String(show))
  el('chatToggleText').textContent=show?'Thu gọn':'Chat'
  el('chatToast').hidden=true
  messages.scrollTop=messages.scrollHeight
 }
 function line(name:string,text:string){
  const p=document.createElement('p'),b=document.createElement('b')
  b.textContent=name+'  '
  p.append(b,text)
  messages.append(p)
  if(messages.childElementCount>60)messages.firstChild?.remove()
  messages.scrollTop=messages.scrollHeight
  if(chat.hidden){
   const toast=el('chatToast')
   toast.hidden=false;toast.textContent=name+' · '+text
   clearTimeout(timer);timer=window.setTimeout(()=>toast.hidden=true,3100)
  }
 }
 function request(kind:string,code=field('roomNumber').value.trim()){
  if(joining||waiting)return
  if(['join','watch'].includes(kind)&&!/^\d{6}$/.test(code)){status('Nhập đủ 6 số trên mã phòng.');return}
  if(kind!=='watch'&&!allowed()){dialog.close();return}
  if(socket?.readyState!==1){
   pending=()=>request(kind,code)
   status('Đang kết nối…');connect();return
  }
  if(!send({kind,code,...options()})){status('Kết nối bận. Hãy thử lại.');return}
  joining=true;displayMode();status('Đang vào sân…')
 }
 function options(){
  return {mode:room.selected(),limit:Number(document.querySelector<HTMLElement>('#limitPick [aria-pressed=true]')?.dataset.limit||5),world:Number(field('world').value)}
 }
 function list(rows:Listing[]){
  const target=el('courtList')
  target.replaceChildren()
  if(!rows.length){
   const blank=document.createElement('p')
   blank.textContent='Chưa có phòng. Hãy mở sân và mời một người bạn.'
   target.append(blank)
  }
  for(const r of rows){
   const row=document.createElement('div'),info=document.createElement('div'),title=document.createElement('b'),subtitle=document.createElement('span'),button=document.createElement('button')
   row.className='courtRow'
   title.textContent='#'+r.code+' · '+venues[r.world]
   const chip=document.createElement('em')
   chip.textContent=modeLabel(r.mode);chip.dataset.mode=r.mode
   title.append(chip)
   subtitle.textContent='Chạm '+r.limit+' · '+(r.playing?r.score.join(' – ')+' · '+r.count+' xem':'Đang chờ đối thủ')
   const mismatch=!r.playing&&r.mode!==room.selected()
   button.dataset.change=String(mismatch)
   button.textContent=r.playing?'Xem trận':mismatch?'Đổi chế độ':'Vào chơi'
   button.onclick=()=>{
    if(!mismatch){request(r.playing?'watch':'join',r.code);return}
    field('roomNumber').value=r.code
    status('Phòng chỉ dùng '+modeLabel(r.mode)+'. Mã đã lưu. Chọn “'+el('switchMode').textContent+'” ở trên.')
    el('switchMode').focus()
   }
   info.append(title,subtitle);row.append(info,button);target.append(row)
  }
 }
 function refresh(){if(dialog.open&&!waiting&&!joining)send({kind:'list'})}
 function show(){
  displayMode()
  const {world,limit}=options()
  el('courtName').textContent=venues[world]+' · Chạm '+limit
  el('myCourt').style.backgroundImage='linear-gradient(90deg,#071b22f2,#071b2233),url('+import.meta.env.BASE_URL+'views/'+Math.min(world,4)+'.jpg)'
  if(!dialog.open)dialog.showModal()
  status(socket?.readyState===1?'':'Đang kết nối…')
  connect();refresh()
 }
 const survey=usage(send,connect)
 function connect(){
  if(socket&&(socket.readyState===0||socket.readyState===1))return
  const ws=cloud?new EdgeRoom():pages?new PagesRoom():new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live')
  socket=ws
  ws.onopen=()=>{
   status('');retry=0;refresh();if(!cloud)survey.flush()
   const action=pending;pending=undefined
   if(dialog.open)action?.()
  }
  ws.onclose=()=>{
   if(socket!==ws)return
   socket=undefined;pending=undefined
   const active=!social.hidden
   if(active)exit()
   reset()
   if(active)dialog.showModal()
   status('Mất kết nối máy chủ. Chọn Làm mới để kết nối lại.')
   if(cloud&&dialog.open&&retry<3){
    status(active?'Trận đã ngắt. Đang kết nối lại sảnh…':'Đang kết nối lại sảnh…')
    window.setTimeout(()=>{if(dialog.open)connect()},1000*2**retry++)
   }
  }
  ws.onmessage=(e:{data:string})=>{
   if(ws!==socket)return
   const m=JSON.parse(e.data)
   switch(m.kind){
    case 'saved':survey.saved(m.rating);break
    case 'list':if(!waiting)list(m.rooms);break
    case 'error':
     joining=false;displayMode()
     if(social.hidden)status(m.text)
     else line('Sân',m.text)
     break
    case 'waiting':
     if(!dialog.open){leave();break}
     waiting=true;joining=false;displayMode()
     el('waitingCourt').hidden=false;el('findCourts').hidden=true
     el('inviteNumber').textContent=m.code
     status('');break
    case 'begin':{
     if(!dialog.open||!joining&&!waiting){leave();break}
     if(m.role!=='viewer'&&m.mode!==room.selected()){leave();status(modeRequired(m.mode));break}
     waiting=joining=false
     field('world').value=String(m.world)
     field('world').dispatchEvent(new Event('change'))
     dialog.close()
     survey.matchId=m.match?.replaceAll('-','')
     if(!room.connect(m.role,m.limit,m.mode,{send,leave}))break
     field('world').disabled=true
     for(const b of document.querySelectorAll<HTMLButtonElement>('[data-place]'))b.disabled=true
     el('waitingCourt').hidden=true;el('findCourts').hidden=false
     el('ping').textContent='Đang kết nối…'
     el('liveCode').textContent='#'+m.code
     el('liveCode').title='Phòng '+modeLabel(m.mode)
     social.hidden=false
     document.body.classList.toggle('watching',room.viewer)
     toggle(room.viewer&&innerWidth>800)
     line('Sân',room.viewer?'Bạn đang xem trực tiếp':'Đã kết nối · '+(room.host?'Chủ sân':'Khách'))
     break
    }
    case 'presence':
     count=m.count
     el('audience').textContent=count+' xem'
     spectators(count,false);break
    case 'chat':case 'emoji':
     if(!social.hidden){
      line(m.name,m.text)
      if(m.kind==='emoji')spectators(count,true)
     }
     break
    case 'ended':
     if(!social.hidden){
      exit();show();status(m.text)
     }
     break
    case 'state':case 'control':case 'hit':if(!social.hidden)room.receive(m)
   }
  }
 }
 el('openLive').onclick=show
 el('dismissClub').onclick=()=>dialog.close()
 dialog.onclose=()=>{pending=undefined;if(waiting||joining)leave()}
 el('cancelCourt').onclick=()=>{leave();refresh();status('Đã hủy phòng.')}
 el('copyNumber').onclick=async()=>{
  try{await navigator.clipboard.writeText(el('inviteNumber').textContent!);status('Đã sao chép mã phòng.')}
  catch{status('Chọn sáu số trên để sao chép.')}
 }
 async function shareLink(watch:boolean){
  const code=watch?el('liveCode').textContent!.slice(1):el('inviteNumber').textContent!
  const url=new URL(location.pathname,location.origin)
  url.hash=(watch?'watch':'join')+'='+code+(!watch&&room.selected()==='camera'?'&mode=camera':'')
  let text='Đã chép liên kết. Gửi cho bạn bè để vào sân.'
  try{await navigator.clipboard.writeText(url.href)}
  catch{text='Gửi mã '+code+' cho bạn bè để vào sân.'}
  if(watch)line('Sân',text)
  else status(text)
 }
 el('copyLink').onclick=()=>void shareLink(false)
 el('watchLink').onclick=()=>void shareLink(true)
 const invite=/^#(join|watch)=(\d{6})(?:&mode=(camera|keyboard))?$/.exec(location.hash)
 if(invite){
  field('roomNumber').value=invite[2]
  displayMode()
  const watch=invite[1]==='watch'
  el(watch?'watchCourt':'enterCourt').classList.add('primary')
  el('clubTitle').textContent=(watch?'Xem phòng #':'Lời mời vào #')+invite[2]
  el('openLive').textContent=(watch?'Xem trận · #':'Vào sảnh · #')+invite[2]
  dialog.showModal()
  const {limit,world}=options()
  el('courtName').textContent=venues[world]+' · Chạm '+limit
  el('myCourt').style.backgroundImage='linear-gradient(90deg,#071b22f2,#071b2233),url('+import.meta.env.BASE_URL+'views/'+Math.min(world,4)+'.jpg)'
  if(!watch&&invite[3]==='camera'&&room.selected()!=='camera')status('Lời mời phòng Camera. Chọn Bật camera rồi mở lại sảnh. Mã phòng đã được giữ.')
  else status('Chọn '+(watch?'Xem':'Vào chơi')+' để kết nối. Bạn có thể đóng sảnh để thiết lập camera trước.')
 }
 el('refreshRooms').onclick=()=>{connect();refresh()}
 el('createCourt').onclick=()=>request('create')
 el('randomCourt').onclick=()=>request('random')
 el('enterCourt').onclick=()=>request('join')
 el('watchCourt').onclick=()=>request('watch')
 el('toggleChat').onclick=()=>toggle(!!chat.hidden)
 el('leaveLive').onclick=()=>{exit();show()}
 el('comment').onsubmit=e=>{
  e.preventDefault()
  const input=field('message')
  if(input.value.trim())send({kind:'chat',text:input.value.trim()})
  input.value=''
 }
 for(const button of el('emotes').querySelectorAll('button'))button.onclick=()=>send({kind:'emoji',text:button.textContent})
 window.setInterval(refresh,3500)
 window.setInterval(()=>{
  if(social.hidden)return
  const route=socket instanceof EdgeRoom?(socket.direct?'direct':'relay'):'local'
  survey.route=route
  el('ping').textContent=room.viewer?'Trực tiếp':room.peerPaused?'Đợi đối thủ…':room.latency?(route==='direct'?'P2P · ':route==='relay'?'Cloudflare · ':'')+Math.round(room.latency)+' ms':'Đang đo…'
 },700)
 window.addEventListener('pagehide',()=>socket?.close())
 return survey
}

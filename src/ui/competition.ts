import {bots,serveSide,type Duel} from '../sim/duel'
import {type Room} from '../net/room'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const say=(id:string,s:string)=>{if(el(id).textContent!==s)el(id).textContent=s}
let banner=0
export function celebrate(text:string,win=true,final=false){
 const note=el('award')
 clearTimeout(banner)
 note.hidden=false
 note.textContent=text
 note.classList.toggle('lost',!win)
 banner=window.setTimeout(()=>note.hidden=true,final?2100:1300)
 if((el('reduced') as HTMLInputElement).checked)return
 note.animate([{opacity:0,scale:'.82'},{opacity:1,scale:'1.08'},{opacity:1,scale:'1'}],{duration:350})
 if(!win)return
 const season=Number((el('world') as HTMLSelectElement).value)
 const colors=[['#fff3fd','#ff93bd','#ffc3d8'],['#ffee77','#b7ef82'],['#ffaf55','#f56331'],['#fff','#b3ecff'],['#6ef5ff','#befef3'],['#ffcd6a','#85ffda']][season]
 for(let i=0;i<(final?105:42);i++){
  const petal=document.createElement('i')
  const side=i%2?1:-1
  petal.style.cssText='background:'+colors[i%colors.length]+';top:58%;left:'+(side>0?4:96)+'%'
  el('celebrate').append(petal)
  const x=side*(9+Math.random()*43)
  const a=petal.animate([
    {transform:'scale(.3)',opacity:0},
    {transform:'translate('+x+'vw,-'+(18+Math.random()*42)+'vh) rotate(230deg)',opacity:1,offset:.36},
    {transform:'translate('+(x*1.45)+'vw,47vh) rotate(670deg) rotateY(260deg)',opacity:0}
  ],{duration:1450+Math.random()*950,delay:Math.random()*170,easing:'ease-out',fill:'backwards'})
  a.onfinish=()=>petal.remove()
 }
}
export function menu(room:Room,play:(limit:number,level:number)=>void,allowed:()=>boolean){
 let limit=5,level=1
 for(const key of ['bot','limit'])for(const node of el(key+'Pick').querySelectorAll('button')){
  node.onclick=()=>{
   for(const b of el(key+'Pick').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===node))
   if(key==='bot'){
    level=Number(node.dataset.bot)
    say('botStyle',['Ưu tiên giữa sân','Đổi hướng linh hoạt','Ép biên và bỏ nhỏ','Chặn sớm · Nhảy đập · Ép góc'][level])
   }else limit=Number(node.dataset.limit)
  }
 }
 el('vsBot').onclick=()=>play(limit,level)
 const output=el('codeOut') as HTMLTextAreaElement
 const input=el('codeIn') as HTMLTextAreaElement
 async function signal(code:string){
  if(!allowed())return
  button('joinRoom').disabled=button('makeRoom').disabled=true
  say('roomState','Đang mở kết nối…')
  try{
   const result=await room.signal(code,limit)
   output.value=result
   el('copyCode').hidden=output.hidden=!result
   if(!room.active)say('roomState',!result?'Đang kết nối với bạn chơi…':room.host?'Gửi mã mời. Dán mã trả lời của bạn vào ô phía trên để kết nối.':'Gửi mã trả lời này cho chủ phòng. Giữ cửa sổ mở.')
   input.value=''
  }catch(e){say('roomState',e instanceof Error&&/^(Phòng chỉ dùng|Mã cũ|Đã đổi chế độ)/.test(e.message)?e.message:'Không mở được kết nối. Kiểm tra mã hoặc tạo phòng mới.')}
  finally{button('joinRoom').disabled=button('makeRoom').disabled=false}
 }
 el('makeRoom').onclick=()=>void signal('')
 el('joinRoom').onclick=()=>{if(input.value.trim())void signal(input.value.trim());else say('roomState','Dán mã đã nhận trước.')}
 el('copyCode').onclick=async()=>{
  output.select()
  try{await navigator.clipboard.writeText(output.value);say('roomState','Đã sao chép. Chuyển mã cho bạn chơi.')}
  catch{say('roomState','Nhấn Ctrl+C để sao chép mã đã chọn.')}
 }
}
export class Scoreboard{
 private seen=0
 constructor(readonly duel:Duel,readonly side:number,readonly viewer=false){}
 update(paused:boolean){
  const d=this.duel,i=this.side,g=d.sides[i],mine=d.server===i
  const opponent=this.viewer?'Khách':d.level<0?'Bạn chơi':'Máy · '+bots[d.level].name
  const score=d.score[i]+' – '+d.score[1-i]
  const name=this.viewer?(mine?'Chủ sân':'Khách'):mine?'Bạn':d.level<0?'Bạn chơi':'Máy'
  say('homeLabel',this.viewer?'Chủ sân':'Bạn')
  const lane=serveSide(d.score[d.server])===1?'phải':'trái'
  say('matchType',d.level<0?'Online · '+(g.cameraControl?'Camera':'Bàn phím'):'Đấu đơn')
  say('race','Chạm '+d.limit)
  say('rivalLabel',opponent)
  say('homePoints',String(d.score[i]));say('awayPoints',String(d.score[1-i]))
  el('homeRow').classList.toggle('serving',mine)
  el('awayRow').classList.toggle('serving',!mine)
  say('serverLabel',name+' giao · '+lane)
  say('rallyLabel',d.rally+' chạm')
  if(this.seen<d.score[0]+d.score[1]){
   this.seen=d.score[0]+d.score[1]
   celebrate((d.winner>=0?(this.viewer?name+' thắng':mine?'Chiến thắng':'Kết thúc'):name+' +1')+'  ·  '+score,this.viewer||mine,d.winner>=0)
  }
  if(paused)say('feedback','Bạn chơi đang tạm dừng')
  else if(!g.paused){
   if(g.phase==='ready')say('feedback',mine?'Giao ô '+lane+(g.cameraControl?' · Vung tay':' · F'):'Nhận giao · Ô '+lane)
   if(g.phase==='return')say('feedback','Về giữa sân')
   if(g.phase==='recovery')say('feedback',d.reason+' · '+name+' giao tiếp')
  }
  if(this.viewer){
   say('matchType','Trực tiếp')
   say('feedback',paused?'Trận đấu đang tạm dừng':g.phase==='ready'?name+' giao ô '+lane:g.phase==='recovery'?d.reason:'Trực tiếp · '+d.rally+' chạm')
  }
  if(g.phase==='results'){
   say('resultHeading',this.viewer?name+' thắng':d.winner===i?'Chiến thắng':'Kết thúc trận')
   say('summary',score+' · '+opponent+' · Pha dài nhất '+d.best+' chạm')
   say('misses','Chạm '+d.limit+' điểm · '+d.reason)
   el('coachSummary').hidden=true
  }
 }
}


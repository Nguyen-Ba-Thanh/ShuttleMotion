import type {Technique} from '../coach/technique'
import type {Arena} from '../render/arena'
import type {Comparison} from '../render/comparison'
import type {Session} from '../coach/session'
import type {Shot} from '../sim/drill'
import {choices,variants,unlocked} from '../coach/profile'

export function compare(session:Session,resources:()=>{arena?:Arena;color:number},train:(shot:Shot)=>void){
 const get=(id:string)=>document.getElementById(id)!
 const input=(id:string)=>get(id) as HTMLInputElement
 const phase=input('modelPhase'),extra=input('modelExtra'),type=input('modelShot')
 const play=input('playModel'),angle=input('spinModel')
 const message=get('modelStatus')
 let custom:Technique|undefined
 let view:Comparison|undefined,request=0,raf=0,shot:Shot='drop'
 function stop(){
  request++
  cancelAnimationFrame(raf);raf=0;play.textContent='Phát chậm'
 }
 function close(){
  stop();view?.dispose();view=undefined;custom=undefined;get('modelName').textContent=''
 }
 function paint(){
  const t=Number(phase.value),hand=session.hand==='left'?-1:1
  const variant=choices.find(id=>variants[id].base===shot)
  const skill=!custom&&extra.checked?variant:undefined
  const learned=session.profile[shot].styles.length>=3
  get('previewVariant').hidden=!!custom||!variant
  if(variant)get('previewExtra').textContent=variants[variant].name
  get('modelName').textContent=custom?custom.name:skill?variants[skill].name:learned?'Dáng đã học':'Chưa có mẫu'
  get('modelTime').textContent=(Math.abs(t)<=65?'Giữ điểm chạm':t<0?'Chuẩn bị':'Theo đà')+' · '+t+' ms'
  const note=learned?'Đang xem dáng đã học. '+(session.personalize?'':'Áp dụng trong trận đang tắt. '):
   'Cần 3 mẫu ổn định để học dáng. '
  const skillNote=skill?(unlocked(session.profile,skill)?'Xem trước kỹ năng đã mở. ':'Xem thử kỹ năng chưa mở. '):''
  if(view){
   message.textContent=custom?'Dáng gốc bên trái · Kỹ năng của bạn bên phải. Kéo thanh để xem hai bên giữ cùng điểm chạm.':skillNote+note+'Kéo thanh để so sánh hai pha trước và sau điểm chạm.'
   view.draw(shot,t/1000,hand,Number(angle.value)*Math.PI/180,resources().color,session.profile,skill,custom)
  }
 }
 async function show(s:Shot,selected?:Technique){
  stop()
  custom=selected
  type.disabled=!!custom
  get('backStudio').hidden=!custom
  get('modelTrain').hidden=!!custom
  const id=request
  shot=s
  type.value=s;phase.value='210'
  try{
   if(!view){
    message.textContent='Đang dựng nhân vật…'
    const {Comparison}=await import('../render/comparison')
    if(id!==request)return
    const arena=resources().arena
    if(!arena)throw Error()
    view=new Comparison(get('modelCanvas') as HTMLCanvasElement,arena.cloneRacket())
   }
   paint()
  }catch{
   message.textContent='Không thể mở chế độ 3D trên thiết bị. Bạn vẫn có thể xem điểm khớp ở Soi động tác.'
  }
 }
 play.onclick=()=>{
  if(raf){stop();return}
  play.textContent='Dừng'
  const start=performance.now()
  let last=0
  function tick(now:number){
   const elapsed=(now-start)*.32
   if(now-last>=40||elapsed>=980){
    phase.value=String(Math.min(490,-490+elapsed));paint()
    last=now
   }
   if(elapsed<980)raf=requestAnimationFrame(tick);else stop()
  }
  raf=requestAnimationFrame(tick)
 }
 get('modelImpact').onclick=()=>{stop();phase.value='0';paint()}
 get('modelTrain').onclick=()=>train(shot)
 type.onchange=()=>void show(type.value as Shot)
 phase.oninput=()=>{stop();paint()}
 angle.oninput=extra.onchange=paint
 return {show,stop,close}
}

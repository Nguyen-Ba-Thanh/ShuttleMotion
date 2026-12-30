import {Session,type Entry} from '../coach/session'
import {cues,labels} from '../coach/analysis'
import {recommend,trend,summary,RoundNotes} from '../coach/advice'
import {download} from '../dataset/recording'
import {variants,choices,unlocked,type Variant} from '../coach/profile'
import {strokes,type Shot,type DropFeed} from '../sim/drill'
import {scope} from './scope'
import {compare} from './comparison'
import type {Arena} from '../render/arena'
import {baseOf,type Technique} from '../coach/technique'
import {studio} from './studio'
import type {PoseFrame} from '../vision/types'
import {celebrate} from './competition'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const inp=(id:string)=>el<HTMLInputElement>(id)
const put=(id:string,text:string)=>{if(el(id).textContent!==text)el(id).textContent=text}
const tips:Record<Shot,string>={
 clear:'Chuẩn bị khuỷu gần ngang vai, vung lên cao để đẩy cầu sâu.',
 smash:'Đón cầu cao, đưa tay vợt nhanh về phía trước. Không bắt buộc nhảy.',
 lift:'Bước chân bên tay vợt về phía cầu rồi hất từ thấp lên cao, sâu về cuối sân.',
 drive:'Giữ vợt trước thân, đón cầu bằng nhịp vung gọn.',
 drop:'D · Đón cao để bỏ nhỏ. Khi cầu thấp, hãm nhẹ trước thân cho cầu vừa qua lưới.',
 serve:'Đưa hai tay lên, thả cầu và đưa vợt thấp về tay giữ cầu.'
}
export const hotkey:Record<Shot,string>={clear:'S',drop:'D',drive:'W',smash:'A',lift:'Q',serve:'E'}
export function message(entry:Entry){
 if(entry.newSkill)return 'Đã mở '+variants[entry.newSkill].name+' · Vào HLV để trang bị'
 if(entry.learned)return 'Đã học dáng '+labels[entry.shot].toLowerCase()
 if(entry.review){
  if(entry.review.issue!=='clean')return cues[entry.review.issue][0]+' · '+cues[entry.review.issue][1]
  if(entry.review.soft)return 'Hãm sát lưới · '+(entry.hit?'Đã trả hợp lệ':'Thử đón sớm hơn')
  if(entry.shot!==entry.review.shot)return 'Trợ đánh đã đổi cú · Không học dáng lần này'
  if(entry.review.quality<75)return 'Tín hiệu yếu · Chưa học dáng'
  return entry.hit?'Nhịp ổn định · Đã ghi nhận mẫu':'Nhịp ổn định · Thử lại điểm đón'
 }
 return ''
}
export function coaching(start:(shot:Shot,feed:DropFeed)=>void,camera:()=>boolean,locked:()=>boolean,resources:()=>{arena?:Arena;color:number},capture:{openCamera:()=>Promise<boolean>;stopCamera:()=>void;play:(s:Technique)=>void}){
 let store:Storage|undefined
 try{store=localStorage}catch{ /* In-memory training remains available. */ }
 const session=new Session(store)
 const dialog=el<HTMLDialogElement>('lab')
 let shot:Shot='drop',tab='plan',eraseAll=false
 const tabs=dialog.querySelectorAll<HTMLButtonElement>('[data-lab]')
 const shots=dialog.querySelectorAll<HTMLButtonElement>('[data-focus]')
 const skills=dialog.querySelectorAll<HTMLButtonElement>('[data-skill]')
 function train(s:Shot){shot=s;show('plan')}
 const viewer=scope(session,train,camera)
 const comparison=compare(session,resources,train)
 const designer=studio(session,{
  ...capture,camera,
  preview:item=>show('labModel',item),
  play:item=>{
   if(!session.enabled||locked()||!session.byKey(item.key))return
   designer.exit();dialog.close();capture.play(item)
  }
 })
 function status(){
  el('openLab').hidden=el('openStudio').hidden=locked()
  el('labResult').hidden=locked()
  el('openLab').classList.toggle('tracking',session.enabled)
  put('openLab',session.enabled?'HLV · '+choices.filter(id=>unlocked(session.profile,id)).length+'/3':'HLV cá nhân')
 }
 function render(){
  status()
  const on=session.enabled
  const profile=session.profile
  el('welcome').hidden=on
  el('labNotice').hidden=session.persistent
  if(!session.persistent)put('labNotice','Bộ nhớ trình duyệt không sẵn sàng. Tiến độ có thể chỉ được giữ trong phiên này.')
  put('labIdentity',on?'Người '+(session.slot+1)+' · Tay '+(session.hand==='left'?'trái':'phải'):'HLV đang tắt')
  inp('coachOn').checked=on
  inp('applyStyle').checked=session.personalize
  inp('labSlot').value=String(session.slot)
  for(const id of ['applyStyle','labSlot','clearSlot'])inp(id).disabled=!on
  put('labInput',camera()?'Camera':'Bàn phím')
  shots.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.focus===shot)))
  put('lessonTitle',labels[shot]+(camera()?'':' · '+hotkey[shot]))
  put('lessonText',tips[shot])
  el('dropPick').hidden=shot!=='drop'
  const count=profile[shot].styles.length
  put('learned',count<3?count+' / 3':session.personalize?'Đang áp dụng':'Đã học · Đang tắt')
  el<HTMLProgressElement>('learnBar').value=count
  put('learnText',count<3?'Cần 3 lần trả hợp lệ cùng kỹ thuật bằng camera, động tác ổn định và tín hiệu ≥ 75%.':'Đã học từ '+count+' mẫu gần nhất. Đổi về dáng gốc trong Hồ sơ.')
  const active=session.modifier(shot)
  put('startLesson','Tập '+(active?variants[active].name:labels[shot]).toLowerCase()+' · 6 lượt')
  inp('startLesson').disabled=!on
  put('lessonHelp',!on?'Bật HLV để bắt đầu.':camera()?'Vung khi có tín hiệu. Cú đánh được khóa theo bài tập, trợ đánh vẫn bật.':'Đứng giữa sân, nhấn '+hotkey[shot]+' theo tín hiệu. Phím F cũng dùng được.')
  put('skillCount',choices.filter(id=>unlocked(profile,id)).length+' / 3 đã mở')
  skills.forEach(b=>{
   const id=b.dataset.skill as Variant
   const spec=variants[id],n=profile[spec.base].hits
   const has=unlocked(profile,id),using=session.equipped===id
   put(id+'Count',labels[spec.base]+' · '+Math.min(n,spec.goal)+'/'+spec.goal)
   el<HTMLProgressElement>(id+'Bar').value=n
   b.disabled=!on
   b.textContent=using?'Gỡ':has?'Trang bị':'Luyện'
   b.setAttribute('aria-label',b.textContent+' '+spec.name)
   b.setAttribute('aria-pressed',String(using))
  })
  const stats=el('labStats')
  stats.replaceChildren()
  const row=(...fields:string[])=>{
   const line=document.createElement('div')
   for(const v of fields){const text=document.createElement('span');text.textContent=v;line.append(text)}
   stats.append(line)
  }
  row('Kỹ thuật','Hợp lệ','Ổn định','Bỏ qua')
  for(const s of strokes){
   const a=profile[s]
   row(labels[s],a.hits+'/'+a.attempts,a.good+'/'+a.graded,String(a.skipped))
  }
  const advice=recommend(profile)
  put('labTrend',trend(profile,advice?.shot??shot))
  put('nextText',advice?.text??'')
  el('nextLesson').hidden=!advice
  if(advice){
   put('nextLesson','Luyện '+labels[advice.shot].toLowerCase())
   el('nextLesson').onclick=()=>train(advice.shot)
  }
  inp('exportLab').disabled=!on
  if(tab==='review')viewer.refresh()
  if(tab==='studio')designer.show()
 }
 function show(next:string,custom?:Technique){
  if(tab==='studio'&&next!=='studio')designer.exit()
  viewer.stop();comparison.stop()
  if(next!=='review')el<HTMLVideoElement>('labVideo').pause()
  if(next==='labModel')void comparison.show(custom?baseOf(custom.kind):shot,custom)
  el('confirmClear').hidden=true
  tab=next
  tabs.forEach(b=>{
   b.setAttribute('aria-pressed',String(b.dataset.lab===tab))
   el(b.dataset.lab!).hidden=b.dataset.lab!==tab
  })
  render()
  dialog.querySelector('.labBody')!.scrollTop=0
 }
 function open(next:string){
  if(locked())return
  if(session.history[0])shot=session.history[0].review?.shot??session.history[0].shot
  show(next)
  dialog.showModal()
 }
 function turn(on:boolean){reset();designer.clear();session.enable(on);viewer.clear();render()}
 tabs.forEach(b=>b.onclick=()=>show(b.dataset.lab!))
 shots.forEach(b=>b.onclick=()=>{shot=b.dataset.focus as Shot;render()})
 skills.forEach(b=>b.onclick=()=>{
  const id=b.dataset.skill as Variant
  if(!unlocked(session.profile,id)){
   shot=variants[id].base;render()
   el('startLesson').focus();return
  }
  session.equip(session.equipped===id?undefined:id)
  shot=variants[id].base;render()
 })
 el('openLab').onclick=()=>open('plan')
 el('openStudio').onclick=()=>open('studio')
 el('labResult').onclick=()=>open(session.history.some(e=>e.review)?'review':'plan')
 el('enableCoach').onclick=el('enableStudio').onclick=()=>turn(true)
 el('backStudio').onclick=()=>show('studio')
 el('buildFromTrace').onclick=()=>{
  const r=viewer.current()
  if(session.enabled&&r){show('studio');designer.use(r,true)}
 }
 el('exportLab').onclick=()=>download('hlv-ca-nhan.csv',summary(session.profile),'text/csv')
 el('closeLab').onclick=()=>dialog.close()
 dialog.onclose=()=>{designer.clear();comparison.close();viewer.clear();el<HTMLDetailsElement>('reviewFile').open=false}
 el('startLesson').onclick=()=>{
  if(!session.enabled||locked())return
  dialog.close();start(shot,inp('dropFeed').value as DropFeed)
 }
 inp('coachOn').onchange=()=>turn(inp('coachOn').checked)
 inp('applyStyle').onchange=()=>{session.setStyle(inp('applyStyle').checked);render()}
 inp('labSlot').onchange=()=>{
  reset();designer.clear();session.select(Number(inp('labSlot').value),session.hand);viewer.clear();show('memory')
 }
 for(const id of ['clearSlot','clearAll'])el(id).onclick=()=>{
  eraseAll=id==='clearAll';el('confirmClear').hidden=false
  put('clearMessage',eraseAll?'Xóa tiến độ, kỹ năng riêng và dáng của cả 3 người, hai tay và tắt HLV?':'Xóa tiến độ, kỹ năng riêng và dáng của hồ sơ và tay đang chọn?')
  el('cancelClear').focus()
 }
 el('cancelClear').onclick=()=>{el('confirmClear').hidden=true}
 el('doClear').onclick=()=>{
  reset();designer.clear();if(eraseAll)session.eraseAll();else session.erase()
  viewer.clear();show('memory')
 }
 let until=0,notes=new RoundNotes()
 function reset(){
  coachReset()
  notes=new RoundNotes()
  el('labSummary').hidden=true
  put('labSummary','')
 }
 function coachReset(){session.interrupt();until=0;hud(0,false)}
 session.onEntry=entry=>{
  notes.add(entry)
  const recap=notes.text()
  el('labSummary').hidden=!recap
  put('labSummary',recap)
  status()
  if(entry.newSkill)celebrate('Mở khóa · '+variants[entry.newSkill].name)
  const text=message(entry)
  if(text){put('labCue',text);until=performance.now()+3200}
 }
 function hud(now:number,available:boolean,focus?:Shot,custom?:Technique){
  const show=available&&session.enabled
  el('labCue').hidden=!show||now>until
  const skill=session.equipped
  const info=custom?custom.key+' · '+custom.name+' · 6 lượt':[focus&&labels[focus]+' · 6 lượt',skill&&variants[skill].name].filter(Boolean).join(' · ')
  el('activeLesson').hidden=!show||!info
  put('activeLesson',show?info:'')
 }
 function observe(frame:PoseFrame){
  if(tab==='studio')designer.push(frame)
  else if(tab==='review')viewer.push(frame)
 }
 function refine(item:Technique){
  if(locked()||session.byKey(item.key)!==item)return
  open('studio');designer.load(item)
 }
 return {session,hud,status,observe,reset,refine}
}

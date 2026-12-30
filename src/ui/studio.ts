import {Take} from '../coach/take'
import {cues,type Review} from '../coach/analysis'
import {loadReview} from '../coach/share'
import {baseOf,keys,names,presets,sampleMotion,validSkill,type SkillKey,type Technique,type Motion,type Kind} from '../coach/technique'
import type {Session} from '../coach/session'
import type {PoseFrame} from '../vision/types'
import {flightEditor} from './flightEditor'
import {draw} from './scope'

const el=(id:string)=>document.getElementById(id)!
const inp=(id:string)=>el(id) as HTMLInputElement
const btn=(id:string)=>el(id) as HTMLButtonElement
const put=(id:string,t:string)=>{if(el(id).textContent!==t)el(id).textContent=t}
type Actions={
 openCamera:()=>Promise<boolean>
 camera:()=>boolean
 stopCamera:()=>void
 preview:(tech:Technique)=>void
 play:(tech:Technique)=>void
}
export function studio(session:Session,actions:Actions){
 const name=inp('skillName'),key=inp('skillKey'),kind=inp('skillKind'),shift=inp('skillShift')
 const record=btn('captureMove'),save=btn('saveSkill'),preview=btn('showMove'),trial=btn('trySkill')
 const selected=()=>kind.value as Kind
 const message=(t:string)=>put('captureMessage',t)
 const status=(t:string)=>put('skillStatus',t)
 let review:Review|undefined,motion:Motion|undefined,editing:SkillKey|undefined,remove:SkillKey|undefined
 let changed=false,initialized=false,startedHere=false,take:Take|undefined,busy=false,timeout=0,request=0
 const flight=flightEditor(selected,alter)
 function value():Technique|undefined{
  if(!motion)return
  return {key:key.value as SkillKey,name:name.value.trim(),kind:selected(),motion,...flight.plan()}
 }
 function controls(){
  const skill=value()
  save.disabled=busy||!motion||!flight.playable()||!key.value
  preview.disabled=busy||!motion
  trial.disabled=busy||!editing||changed||!session.byKey(editing??'')
  kind.disabled=busy
  inp('skillUpload').disabled=busy
  btn('newSkill').disabled=busy
  el('skillList').toggleAttribute('inert',busy)
  save.textContent=editing?'Cập nhật '+key.value:'Lưu kỹ năng'+(key.value?' · '+key.value:'')
  el('shiftControl').hidden=!review||busy
  if(!busy&&skill&&session.byKey(skill.key)&&skill.key!==editing)save.disabled=true
 }
 function alter(){
  changed=true
  controls()
  status('Chưa lưu · '+(editing?'Cập nhật để dùng thay đổi.':'Tên, động tác và đường cầu chỉ lưu trên trình duyệt này.'))
 }
 function stop(){
  request++
  clearTimeout(timeout);take=undefined;busy=false
  record.textContent=motion?'Ghi lại':'Ghi bằng camera'
  controls()
 }
 function exit(){
  if(busy){
   stop()
   message(motion?'Đã dừng ghi. Vẫn giữ mẫu trước.':'Đã dừng ghi. Bạn có thể thử lại.')
  }
  if(startedHere){
   startedHere=false
   actions.stopCamera()
  }
 }
 function placeholder(){
  el('moveEmpty').hidden=false
  const canvas=el('moveCanvas') as HTMLCanvasElement
  canvas.getContext('2d')!.clearRect(0,0,canvas.width,canvas.height)
 }
 function options(prefer=key.value){
  const list=el('skillKey') as HTMLSelectElement
  list.replaceChildren()
  for(const k of keys){
   const o=new Option(k,k)
   o.disabled=!!session.byKey(k)&&k!==editing
   if(o.disabled)o.text+=' · đã dùng'
   list.add(o)
  }
  const valid=[...list.options].filter(o=>!o.disabled)
  list.value=valid.find(o=>o.value===prefer)?.value??editing??valid[0]?.value??''
 }
 function shelf(){
  el('removeBox').hidden=true;remove=undefined
  put('skillCountLocal',session.skills.length+' / '+keys.length+' phím')
  const list=el('skillList')
  list.replaceChildren()
  for(const k of keys){
   const item=session.byKey(k)
   if(!item)continue
   const row=document.createElement('article')
   const info=document.createElement('div'),keycap=document.createElement('kbd'),detail=document.createElement('small')
   keycap.textContent=item.key
   detail.textContent=names[item.kind]+' · '+item.depth.toFixed(2).replace('.',',')+' m'
   info.append(item.name,detail)
   const edit=document.createElement('button'),del=document.createElement('button')
   edit.dataset.edit=k;edit.textContent='Sửa';edit.setAttribute('aria-label','Sửa '+item.name)
   edit.onclick=()=>{load(item);name.focus()}
   del.dataset.remove=k;del.textContent='Xóa';del.setAttribute('aria-label','Xóa '+item.name)
   del.onclick=()=>{
    remove=k
    el('removeBox').hidden=false
    put('removeText','Xóa “'+item.name+'” và giải phóng phím '+item.key+'?')
    btn('undoRemove').focus()
   }
   const play=document.createElement('button')
   play.textContent='Tập';play.dataset.practice=k
   play.setAttribute('aria-label','Tập '+item.name+' bằng bàn phím')
   play.onclick=()=>actions.play(item)
   row.append(keycap,info,play,edit,del);list.append(row)
  }
 }
 function load(s?:Technique){
  stop()
  initialized=true;editing=s?.key;review=undefined;motion=s?.motion;changed=false
  name.value=s?.name??''
  kind.value=s?.kind??'lift'
  options(editing)
  shift.value='0'
  flight.fill(s??presets[selected()])
  placeholder()
  put('moveBadge',s?'Đã lưu · 13 mốc':'Chưa có mẫu')
  message(s?'Bấm Xem 3D để phát lại dáng đã lưu. Có thể ghi lại để thay mẫu.':'Giữ hai vai, khuỷu và cổ tay trong hình. Giữ yên nửa giây rồi vung khi có tín hiệu.')
  status(!key.value?'Đã dùng hết phím. Sửa hoặc xóa một kỹ năng trước.':s?'Chỉnh thông số hoặc thử 6 lượt.':'Chọn động tác gốc, ghi một cú rồi chọn điểm rơi.')
  record.textContent=motion?'Ghi lại':'Ghi bằng camera'
  drawSaved();shelf();controls()
 }
 function drawSaved(){
  if(!motion)return
  el('moveEmpty').hidden=true
  if(review){
   draw(review.trace,Number(shift.value),undefined,undefined,'moveCanvas')
   put('shiftLabel',(Number(shift.value)>0?'+':'')+shift.value+' ms')
   return
  }
  // Reconstruct only the normalized wrist path for already saved skills.
  const canvas=el('moveCanvas') as HTMLCanvasElement,c=canvas.getContext('2d')!
  c.clearRect(0,0,canvas.width,canvas.height)
  c.beginPath();c.strokeStyle='#87f5d2';c.lineWidth=7;c.lineJoin='round'
  const raw=motion.map(v=>[v[2]/.75,-v[3]/.61])
  const bounds=(i:number)=>{
   const values=raw.map(p=>p[i]),min=Math.min(...values),max=Math.max(...values)
   return {mid:(max+min)/2,span:max-min}
  }
  const x=bounds(0),y=bounds(1)
  const size=Math.min(6,685/Math.max(1,x.span),360/Math.max(1,y.span))
  const xy=raw.map(([a,b])=>[432+(a-x.mid)*size,247+(b-y.mid)*size])
  for(const [x,y] of xy)c.lineTo(x,y)
  c.stroke()
  xy.forEach(([x,y],i)=>{
   c.fillStyle=i===0?'#ffffff':i===12?'#82eac1':'#9ed7d2'
   c.beginPath();c.arc(x,y,i===0||i===12?12:7,0,Math.PI*2);c.fill()
  })
  c.fillStyle='#ffdc89';c.beginPath();c.arc(xy[6][0],xy[6][1],15,0,Math.PI*2);c.fill()
  c.fillStyle='#bad6e1';c.font='29px system-ui';c.fillText('Cổ tay · 13 mốc',32,522)
  c.fillStyle='#ffdc89';c.fillText('● Mốc vung',627,522)
 }
 function use(r:Review,fromReview=false){
  const clip=sampleMotion(r,0)
  if(!clip||r.shot==='serve'){
   message(!r.metrics?cues[r.issue][0]+'. '+cues[r.issue][1]:'Mẫu chưa đủ rõ. Giữ tay trong hình và thử lại.')
   if(motion)drawSaved()
   else placeholder()
   return
  }
  if(fromReview){
   load()
   const k=r.shot==='drop'&&r.soft?'block':r.shot
   kind.value=k;flight.fill(presets[k])
  }
  review=r;motion=clip;shift.value='0'
  put('moveBadge','Tín hiệu '+r.quality+'%')
  message('Đã nhận '+r.trace.length+' khung. Chọn mốc vung và xem lại trước khi lưu.')
  record.textContent='Ghi lại'
  drawSaved();alter()
 }
 function push(f:PoseFrame){
  if(!take)return
  const observed=take.push(f)
  if(take.result){
   const r=take.result
   stop();exit();use(r);return
  }
  if(observed?.pose){
   el('moveEmpty').hidden=true
   draw([{t:0,pose:observed.pose}],0,undefined,undefined,'moveCanvas')
  }
  message(take.state==='follow'?'Theo đà · Giữ tay trong khung.':
   take.state==='ready'?'Vung ngay · '+names[selected()]:
   observed?.pose?'Giữ yên tay vợt nửa giây.':'Đưa hai vai, khuỷu và cổ tay vào khung.')
 }
 record.onclick=async()=>{
  if(busy){exit();if(motion)drawSaved();else placeholder();return}
  const id=++request
  busy=true;controls()
  record.textContent='Hủy ghi'
  message('Đang mở camera…')
  if(!actions.camera()){
   startedHere=true
   const ok=await actions.openCamera().catch(()=>false)
   if(id!==request)return
   if(!ok){
    stop();exit();message('Chưa mở được camera. Kiểm tra quyền hoặc dùng tệp điểm khớp của bạn.');return
   }
  }
  take=new Take(baseOf(selected()))
  message('Chuẩn bị · Giữ yên cổ tay khoảng nửa giây.')
  timeout=window.setTimeout(()=>{
   stop();exit();message('Chưa thu được cú vung. Kiểm tra góc quay rồi thử lại.')
   if(motion)drawSaved();else placeholder()
  },18000)
 }
 shift.oninput=()=>{
  if(!review)return
  const clip=sampleMotion(review,Number(shift.value))
  if(!clip){shift.value='0';motion=sampleMotion(review,0);message('Cần đủ khung trước và sau mốc vung. Đã về mốc 0.')}
  else motion=clip
  drawSaved();alter()
 }
 name.oninput=key.onchange=alter
 kind.onchange=()=>{
  flight.fill(presets[selected()])
  if(motion)message('Vẫn giữ mẫu cũ. Hãy ghi lại nếu muốn thay động tác.')
  alter()
 }
 btn('newSkill').onclick=()=>{load();name.focus()}
 inp('skillUpload').onchange=async()=>{
  const input=inp('skillUpload'),file=input.files?.[0]
  input.value=''
  if(!file)return
  const id=++request
  try{
   if(file.size>65536)throw Error()
   const json=await file.text()
   if(id!==request)return
   if(JSON.parse(json)?.format!=='sm-review-1')throw Error()
   const r=loadReview(json,'clear')
   if(r.shot==='serve')throw Error()
   const k=r.soft?'block':r.shot
   if(r.metrics&&kind.value!==k){kind.value=k;flight.fill(presets[k])}
   use(r)
  }catch{if(id===request)message('Cần tệp JSON của một cú đánh từ Soi động tác, trừ giao cầu.')}
 }
 save.onclick=()=>{
  const skill=value()
  if(!skill||busy)return
  if(!validSkill(skill)){status('Tên cần 2–28 ký tự, không chứa dấu < hoặc >.');name.focus();return}
  if(!session.saveSkill(skill,editing)){status('Không thể lưu. Chọn một phím trống.');return}
  editing=skill.key;changed=false
  shelf();options();controls()
  status('Đã lưu “'+skill.name+'” · Phím '+skill.key+(session.persistent?'':' · Chỉ trong phiên này'))
 }
 trial.onclick=()=>{
  const item=editing&&session.byKey(editing)
  if(item&&!changed)actions.play(item)
 }
 preview.onclick=()=>{
  const s=value()
  if(s)actions.preview({...s,name:s.name||'Dáng của bạn'})
 }
 btn('undoRemove').onclick=()=>{remove=undefined;el('removeBox').hidden=true}
 btn('confirmRemove').onclick=()=>{
  if(!remove||busy)return
  const k=remove
  session.deleteSkill(k)
  if(editing===k)load()
  else{shelf();options();controls()}
  status('Đã xóa · Phím '+k+' đã trống.')
 }
 function clear(){
  exit();request++
  review=motion=editing=remove=undefined;initialized=false;changed=false
  placeholder();name.value='';el('skillList').replaceChildren()
  el('skillImport').removeAttribute('open')
  status('');message('')
 }
 function show(){
  el('studioConsent').hidden=session.enabled
  el('studioEditor').hidden=!session.enabled
  if(!session.enabled)return
  if(!initialized)load()
  else{options();controls();shelf()}
 }
 return {push,show,exit,clear,use,load}
}

import {Take} from '../coach/take'
import type {PoseFrame} from '../vision/types'
import {region,refineRegion,type ShoulderBox} from '../coach/crop'
import {orient} from '../calibration/play'
import {analyse,observe,type Sample,cues,labels,type Review,type Pose,type Trace,type XY} from '../coach/analysis'
import type {Session} from '../coach/session'
import {loadReview,share} from '../coach/share'
import type {Shot} from '../sim/drill'
import {download} from '../dataset/recording'
import {motion} from '../motion/library'
import {sample} from '../motion/fit'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const input=(id:string)=>el<HTMLInputElement>(id)
function demo(shot:Shot):Trace{
 const track=motion(0,shot)
 if(!track)return []
 return Array.from({length:19},(_,i)=>{
  const t=(i-9)*40
  const f=sample(track,t/1000),s=Math.sin(f[1])/2
  return {t,pose:{arm:{x:.5,y:s},other:{x:-.5,y:-s},hip:{x:0,y:-1.3},
   elbow:{x:.5+f[9]/.4,y:s+f[10]/.4},wrist:{x:.5+f[12]/.4,y:s+f[13]/.4},
   balance:{x:-.5+f[6]/.4,y:-s+f[7]/.4}}}
 })
}
function closest(trace:Trace,t:number){
 return trace.reduce((a,b)=>Math.abs(a.t-t)<Math.abs(b.t-t)?a:b)
}
export function draw(trace:Trace,t:number,reference?:Trace,focus?:string,canvas='motionScope'){
 const c=el<HTMLCanvasElement>(canvas).getContext('2d')!
 const w=c.canvas.width,h=c.canvas.height
 c.clearRect(0,0,w,h)
 const scale=Math.min(123,...[...trace,...reference??[]].flatMap(({pose:p})=>[p.wrist,p.elbow,p.balance,p.hip].flatMap(v=>v?[(w*.46)/(Math.abs(v.x)+.01),(h*.43)/(Math.abs(v.y)+.01)]:[])))
 const px=(p:XY)=>w/2+p.x*scale,py=(p:XY)=>h/2-p.y*scale
 function line(points:XY[],color:string,width:number){
  c.beginPath();c.lineWidth=width;c.strokeStyle=color;c.lineJoin='round';c.lineCap='round'
  points.forEach(p=>c.lineTo(px(p),py(p)));c.stroke()
 }
 for(let i=-5;i<=5;i++){
  line([{x:i,y:-6},{x:i,y:6}],'#bfe7ff14',1)
  line([{x:-6,y:i},{x:6,y:i}],i?'#bfe7ff14':'#bfe7ff55',i?1:2)
 }
 function dot(p:XY,color:string,r:number){
  c.beginPath();c.fillStyle=color;c.arc(px(p),py(p),r,0,Math.PI*2);c.fill()
 }
 function skeleton(p:Pose,ghost=false){
  const arm=ghost?'#ffda85bc':'#75f6d2',body=ghost?'#ffda8570':'#89abc0',width=ghost?6:12
  if(p.hip)line([p.arm,p.hip,p.other],body,width*.55)
  line([p.other,p.arm],body,width)
  if(p.balance&&p.free)line([p.other,p.free,p.balance],body,width*.8)
  if(p.balance)dot(p.balance,body,width)
  line([p.arm,p.elbow,p.wrist],arm,width)
  for(const pt of [p.arm,p.other,p.elbow,p.wrist]){
   if(!ghost)dot(pt,'#081f2b',width*1.45)
   dot(pt,pt===p.other?body:arm,width)
  }
  if(!ghost&&focus){
   const highlight=focus==='elbow'?p.elbow:p.wrist
   dot(highlight,'#ff805042',34);dot(highlight,'#ffad87',13)
  }
 }
 if(reference?.length)skeleton(closest(reference,t).pose,true)
 c.setLineDash([7,11]);line(trace.map(p=>p.pose.wrist),'#a1f6ea77',4);c.setLineDash([])
 line(trace.filter(p=>p.t<=t).map(p=>p.pose.wrist),'#38ead1',4)
 if(trace.length)skeleton(closest(trace,t).pose)
 c.fillStyle='#b9d3dc';c.font='500 22px system-ui'
 c.fillText('Vai',16,h/2-12)
 if(!trace.length)c.fillText('Chưa đủ điểm khớp',w/2-108,h/2+45)
}

export function scope(session:Session,train:(s:Shot)=>void,camera:()=>boolean){
 const pick=el<HTMLSelectElement>('chooseTrace'),slider=input('traceTime')
 const play=el<HTMLButtonElement>('playTrace'),compare=input('traceCompare')
 const file=input('reviewUpload'),error=el('reviewError')
 let selected:Review|undefined,external:Review|undefined
 let take:Take|undefined,shadow=false,timeout=0
 const startTake=el<HTMLButtonElement>('startTake'),state=el('takeState')
 function cancel(){
  clearTimeout(timeout)
  take=undefined
  pick.disabled=input('takeShot').disabled=false
  el('scopeGrid').classList.remove('taking')
  startTake.textContent='Thử một nhịp'
  state.textContent=!camera()?'Chọn Camera trong Thiết lập sân trước khi tập.':!session.enabled?'Bật HLV trong Lộ trình để thử.':'Chỉ xem, không tính vào thành tích.'
  startTake.disabled=!session.enabled||!camera()
 }
 function cue(title:string,detail:string){
  if(el('traceTitle').textContent===title)return
  el('traceTitle').textContent=state.textContent=title
  el('traceAdvice').textContent=detail
 }
 startTake.onclick=()=>{
  if(take){cancel();update();return}
  stop()
  take=new Take(input('takeShot').value as Shot)
  startTake.textContent='Dừng tập'
  pick.disabled=input('takeShot').disabled=true
  el('scopeGrid').classList.add('taking')
  el('reviewTime').textContent=labels[take.shot]
  cue('Đứng vào khung','Giữ yên tay vợt khoảng nửa giây. Khi có tín hiệu, vung một lần.')
  draw([],0)
  timeout=window.setTimeout(()=>{
   cancel();update();state.textContent='Chưa thấy cú vung sau 16 giây. Kiểm tra camera và thử lại.'
  },16000)
 }
 function push(f:PoseFrame){
  if(!take)return
  const frame=take.push(f)
  if(take.result){
   external=take.result;shadow=true
   cancel();refresh(true);return
  }
  if(frame?.pose)draw([{pose:frame.pose,t:0}],0)
  if(take.state==='follow')cue('Đang xem theo đà','Hoàn tất động tác và giữ tay trong khung.')
  else if(!frame?.pose)cue('Cần thấy tay vợt','Giữ vai, khuỷu và cổ tay trong khung hình.')
  else if(take.state==='hold')cue('Giữ tư thế chuẩn bị','Giữ yên cổ tay trong nửa giây.')
  else cue('Vung ngay · '+labels[take.shot],'Thực hiện một lần rồi để tay đi theo đà.')
 }
 let trace:Trace=[],reference:Trace|undefined,shot:Shot='clear'
 const video=el<HTMLVideoElement>('labVideo'),clip=input('clipVideoFile'),run=el<HTMLButtonElement>('clipAnalyse')
 const clipState=el('clipFeedback')
 const area=el('clipWindow'),box=el('clipBox'),controls=el('clipFocus')
 function crop(){
  return {x:Number(input('clipX').value)/100,y:Number(input('clipY').value)/100,zoom:Number(input('clipZoom').value)}
 }
 function updateBox(){
  const {x,y,zoom}=crop()
  const [left,top,width,height]=region(100,100,zoom,x,y)
  box.hidden=zoom===1
  Object.assign(box.style,{left:left+'%',top:top+'%',width:width+'%',height:height+'%'})
 }
 for(const id of ['clipX','clipY','clipZoom'])input(id).oninput=updateBox
 el('nearSide').onclick=()=>{
  input('clipX').value='50';input('clipY').value='70';input('clipZoom').value='2'
  input('clipBack').checked=true
  updateBox()
 }
 let url='',task:AbortController|undefined
 let raf=0,request=0
 function stop(){cancelAnimationFrame(raf);raf=0;play.textContent='Phát chậm'}
 function paint(){
  const at=Number(slider.value)
  el('reviewTime').textContent=(at>0?'+':'')+at+' ms'
  draw(trace,at,compare.checked?reference:undefined,selected?.issue==='clean'?undefined:selected?.issue)
 }
 function update(){
  stop()
  const item=session.history[Number(pick.value)]
  const fromFile=pick.value==='file'
  selected=fromFile?external:item?.review
  shot=selected?.shot??'clear'
  trace=selected?.trace??demo(shot)
  const match=session.history.find(e=>e.review!==selected&&e.hit&&e.review?.shot===shot&&!!e.review.soft===!!selected?.soft&&e.review.issue==='clean'&&e.review.quality>=75)
  reference=match?.review?.trace
  el('compareLabel').hidden=!reference||!selected||!trace.length
  el('shareTrace').hidden=!selected?.metrics||fromFile&&!shadow
  el('buildFromTrace').hidden=!session.enabled||el('shareTrace').hidden||selected?.shot==='serve'||(selected?.quality??0)<65
  el('retryMotion').hidden=!session.enabled
  el('traceTitle').textContent=selected?cues[selected.issue][0]:'Minh họa phông cầu'
  el('traceAdvice').textContent=selected?cues[selected.issue][1]:'Đây là mẫu 2D của game. Bật HLV và đánh bằng camera hoặc mở tệp điểm khớp để xem động tác của bạn.'
  const m=selected?.metrics
  const detail=el('traceDetail')
  detail.textContent=''
  if(selected){
   const lines=[fromFile?(shadow?'Tập không cầu':'Mẫu ngoài · Chỉ xem'):(item.hit?'Hợp lệ':'Chưa trả được cầu')+(item.shot!==shot?' · Trợ đánh đổi sang '+labels[item.shot]:''),selected.soft?'Hãm sát lưới':labels[shot]]
   if(m){
    const [name,value]=shot==='lift'?['Biên độ đi lên',m.rise]:shot==='serve'?['Khoảng cách tay',m.gap!]:shot==='drive'||selected.soft?['Biên độ vung',m.span]:selected.issue==='elbow'?['Khuỷu so với vai',m.elbow]:['Cổ tay so với vai',m.height]
    lines.push(name+' '+value.toFixed(2)+' lần bề rộng vai')
    if(!fromFile)lines.push('Tín hiệu '+selected.quality+'%')
   }else lines.push('Đã bỏ qua khi học dáng')
   detail.textContent=lines.join(' · ')
  }
  slider.min=String(trace[0]?.t??0);slider.max=String(trace.at(-1)?.t??0);slider.value='0'
  play.disabled=slider.disabled=input('atStrike').disabled=!trace.length
  paint()
 }
 function refresh(first=false){
  cancel()
  const prior=pick.value
  pick.replaceChildren()
  if(external)pick.add(new Option((shadow?'Tập không cầu · ':'Tệp ngoài · ')+labels[external.shot],'file'))
  session.history.forEach((e,i)=>{
   if(e.review)pick.add(new Option('#'+(i+1)+' · '+labels[e.review.shot]+' · '+cues[e.review.issue][0],String(i)))
  })
  if(!pick.options.length)pick.add(new Option('Minh họa · Phông cầu','demo'))
  if(!first&&[...pick.options].some(o=>o.value===prior))pick.value=prior
  update()
 }
 slider.oninput=()=>{stop();paint()}
 compare.onchange=paint
 pick.onchange=update
 el('atStrike').onclick=()=>{stop();slider.value='0';paint()}
 play.onclick=()=>{
  if(raf){stop();return}
  const max=Number(slider.max)
  const from=Number(slider.value)>=max-1||slider.value==='0'?Number(slider.min):Number(slider.value)
  const start=performance.now()
  play.textContent='Dừng'
  function tick(now:number){
   const t=Math.min(max,Math.round(from+(now-start)*.32))
   slider.value=String(t);paint()
   if(t<max)raf=requestAnimationFrame(tick)
   else stop()
  }
  raf=requestAnimationFrame(tick)
 }
 el('retryMotion').onclick=()=>train(shot)
 el('shareTrace').onclick=()=>{
  if(selected?.metrics&&(pick.value!=='file'||shadow))download('dong-tac-'+shot+'.json',share(selected),'application/json')
 }
 el('readReview').onclick=async()=>{
  const f=file.files?.[0]
  if(!f||!f.size||f.size>8*1024*1024){error.textContent='Chọn tệp JSON hoặc CSV của game, tối đa 8 MB.';return}
  const id=++request
  try{
   const text=await f.text()
   if(id!==request)return
   const time=input('reviewAt')
   if(!time.validity.valid)throw Error()
   external=loadReview(text,input('reviewShot').value as Shot,time.value?time.valueAsNumber*1000:undefined)
   shadow=false;error.textContent='';refresh(true)
   el('motionScope').scrollIntoView({block:'nearest'})
  }catch{error.textContent='Không đọc được mẫu. Kiểm tra định dạng ShuttleMotion và mốc thời gian.'}
 }
 function removeVideo(){
  task?.abort();task=undefined;video.controls=true
  if(url){
   video.pause();video.removeAttribute('src');video.load()
   URL.revokeObjectURL(url);url=''
  }
  clipState.textContent='';run.disabled=true
  area.hidden=controls.hidden=video.hidden=el('clipRemove').hidden=true
  input('clipX').value=input('clipY').value='50';input('clipZoom').value='1';box.hidden=true
 }
 clip.onchange=()=>{
  removeVideo()
  const f=clip.files?.[0]
  if(!f)return
  url=URL.createObjectURL(f);video.src=url
  area.hidden=video.hidden=el('clipRemove').hidden=false
 }
 video.onloadedmetadata=()=>{
  controls.hidden=false
  area.style.width=Math.min(960,video.videoWidth/video.videoHeight*window.innerHeight*.37)+'px'
  run.disabled=false;clipState.textContent='Dừng ở mốc vung rồi chọn phân tích.'}
 video.onerror=()=>{if(url)clipState.textContent='Không mở được video. Hãy dùng MP4 hoặc WebM.'}
 el('clipRemove').onclick=()=>{removeVideo();clip.value=''}
 run.onclick=async()=>{
  video.pause()
  const at=video.currentTime
  if(at<.4||!Number.isFinite(video.duration)||at>video.duration-.4){
   clipState.textContent='Chọn mốc cách hai đầu video ít nhất 0,4 giây.';return
  }
  task?.abort()
  const job=task=new AbortController()
  const kind=input('clipType').value as Shot
  const back=input('clipBack').checked,left=input('clipLeft').checked
  run.disabled=true;video.controls=false
  clipState.textContent='Đang mở mô hình trên máy…'
  try{
   const {scanPose}=await import('../motion/extract')
   job.signal.throwIfAborted()
   const frames:Sample[]=[],centers:ShoulderBox[]=[]
   const selected=crop()
   const w=video.videoWidth,h=video.videoHeight
   const base=region(w,h,selected.zoom,selected.x,selected.y)
   await scanPose(video,at,left,(frame)=>{
    const a=frame.landmarks[11],b=frame.landmarks[12]
    if(a?.visibility>=.6&&b?.visibility>=.6)
     centers.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,width:Math.abs(a.x-b.x)})
    frames.push(observe(orient(frame,back)))
    clipState.textContent='Đã đọc '+frames.length+' khung hình'
   },job.signal,selected)
   if(job.signal.aborted)return
   let review=analyse(kind,at*1000,frames)
   const closer=refineRegion(w,h,base,centers)
   if(!review.metrics&&closer&&input('autoClip').checked){
    const extra:Sample[]=[]
    await scanPose(video,at,left,frame=>{
     extra.push(observe(orient(frame,back)))
     clipState.textContent='Thử lại gần vai · '+extra.length+' khung hình'
    },job.signal,closer)
    if(job.signal.aborted)return
    const second=analyse(kind,at*1000,extra)
    if(second.metrics)review=second
   }
   shadow=false;external=review
   clipState.textContent=labels[kind]+' · '+at.toFixed(2)+' giây · '+cues[external.issue][0]
   refresh(true)
   el('motionScope').scrollIntoView({block:'nearest'})
  }catch{
   if(!job.signal.aborted)clipState.textContent='Chưa phân tích được. Kiểm tra video và tệp mô hình trên máy.'
  }finally{
   if(job===task){video.controls=true;run.disabled=false;task=undefined}
  }
 }
 function clear(){
  cancel();shadow=false
  removeVideo();clip.value='';video.controls=true
  el<HTMLDetailsElement>('reviewVideo').open=false
  request++;stop();external=selected=reference=undefined;trace=[];file.value='';error.textContent=''
  pick.replaceChildren()
  el<HTMLCanvasElement>('motionScope').getContext('2d')?.clearRect(0,0,864,566)
 }
 return {refresh,current:()=>selected,stop:()=>{stop();cancel()},clear,push}
}

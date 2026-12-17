import './ui/style.css'
import {motionPanel} from './ui/motion'
import { template } from './ui/template'
import { Arena } from './render/arena'
import { Effects } from './audio/effects'
import { Drill, strokes, type Mode } from './sim/drill'
import { clamp } from './sim/court'
import { roster, values, type Levels } from './sim/profiles'
import { Camera } from './vision/camera'
import { RacketDetector } from './vision/racket'
import type { PoseFrame } from './vision/types'
import { Guide } from './calibration/guide'
import { defaultQuad, FootFilter, homography, type Quad } from './calibration/mapping'
import { Heuristic } from './gestures/recognizer'
import { csv, download, Recorder, replay } from './dataset/recording'

document.querySelector('#app')!.innerHTML=template
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const control=(id:string)=>el<HTMLInputElement>(id)
const say=(id:string,message:string)=>{if(el(id).textContent!==message)el(id).textContent=message}
const video=el<HTMLVideoElement>('video')
const audio=new Effects()
let arena:Arena|undefined
try{arena=new Arena(el('stage'))}catch{say('feedback','Trình duyệt cần WebGL2 để hiển thị sân')}
control('world').onchange=()=>{
  const index=Number(control('world').value)
  say('title',['Rừng mùa xuân','Rừng mùa hè','Rừng mùa thu','Rừng mùa đông','Vịnh xanh','Sân trong nhà'][index])
  say('place',index===4?'ĐẠI DƯƠNG':index===5?'NHÀ THI ĐẤU':'THUNG LŨNG')
  document.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(b=>b.setAttribute('aria-pressed',String(index===4?b.dataset.place==='4':index<4&&b.dataset.place==='0')))
  arena?.world.set(index)
  audio.setWorld(index)
  el('events').hidden=index!==4
}
control('evening').onchange=()=>{if(arena)arena.world.evening=control('evening').checked}
control('weather').oninput=()=>{if(arena)arena.world.weather=Number(control('weather').value)}
control('forecast').onchange=()=>arena?.showForecast(control('forecast').checked)
control('assist').onchange=()=>{if(game)game.assist=control('assist').checked}
el('fish').onclick=()=>arena?.world.event(true)
el('sail').onclick=()=>arena?.world.event(false)
if(arena)arena.world.onStep=(x,sea,strength)=>audio.step(x,sea,strength)
document.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(button=>{
 button.onclick=()=>{
  control('world').value=button.dataset.place!
  control('world').dispatchEvent(new Event('change'))
 }
})
control('quality').onchange=()=>{
 if(!arena)return
 const quality=Number(control('quality').value)
 arena.low=quality===1
 arena.renderer.setPixelRatio(arena.low?.72:Math.min(devicePixelRatio,quality))
}
control('rotate').oninput=()=>{if(arena)arena.previewAngle=Number(control('rotate').value)}
el('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
control('nature').oninput=()=>{
 audio.nature=Number(control('nature').value)
 audio.environment(control('world').value==='4',!!game?.paused)
}
control('sport').oninput=()=>{audio.sport=Number(control('sport').value)}
function settings(open:boolean){
 document.body.classList.toggle('playing',!open)
 el('options').hidden=!game
 say('options',open?'Trở lại sân':'Thiết lập')
 if(game)manualPause=open
}
el('options').onclick=()=>settings(document.body.classList.contains('playing'))
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&game&&!event.repeat)el('options').click()
})
const recognizer=new Heuristic()
const recorder=new Recorder()
const filter=new FootFilter()
let game:Drill|undefined
let selected=0
const levels=roster.map(entry=>({...entry.levels}))
let input:'sim'|'camera'|'replay'='sim'
let manualPause=false
let trackingPause=false
let pausedUntil=0
let lastPose=-Infinity
let lastUsable=-Infinity
let goodSince=Infinity
let lastRacket=-Infinity
let depthNear=false,depthFar=false
let trackingStarted=false
let bodyPresent=false
let feetInside=false
let rehearsals=new Set<string>()
let cameraOperation=0
let currentCaptureTime=0
let moveTarget={x:0,z:3.65}
let pendingMode:Mode|undefined
let jumpUntil=0
let qualitySamples:number[]=[]
let poseTimes:number[]=[]
let projectedWidth=0,projectedHeight=0
const keys=new Set<string>()
const reduced=control('reduced')
reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
const detector=new RacketDetector(status=>{
  say('racketStatus',status)
  control('equipment').disabled=status!=='Mô hình vợt đã tải'
  if(control('equipment').disabled)control('equipment').checked=false
})
const guide=new Guide(el('guide'),()=>resetCalibration(false))
try {
  const saved=localStorage.getItem('shuttlemotion.guide')
  if(saved){
    const candidate=JSON.parse(saved) as Quad
    if(Array.isArray(candidate)&&candidate.length===4&&candidate.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&homography(candidate)){
      guide.quad=candidate
      control('saveGuide').checked=true
    }
  }
}catch { /* Storage is optional. */ }
const phases={countdown:'Chuẩn bị',ready:'Sẵn sàng',feed:'Cầu đến',return:'Đường cầu trả',recovery:'Về giữa sân',results:'Kết quả'}
const modes={defense:'Tập phòng thủ',serve:'Tập giao cầu',practice:'Tập tự do'}
const feedback:Record<string,string>={hit:'Trả cầu hợp lệ',out:'Cầu ra ngoài',net:'Cầu chạm lưới',height:'Vợt lệch độ cao của cầu',reach:'Cầu ngoài tầm vợt',early:'Đánh quá sớm',late:'Đánh quá muộn'}
const axes:Record<keyof Levels,string>={speed:'Tốc độ',jump:'Bật cao',power:'Lực đánh',recovery:'Hồi phục'}
const conditions=['center','left','right','reach','swingLeft','swingRight']
const instructions:Record<string,string>={center:'Đứng giữa khung',left:'Bước sang trái',right:'Bước sang phải',reach:'Giơ tay cầm vợt lên',swingLeft:'Đánh chậm về trái',swingRight:'Đánh chậm về phải'}
let nextCondition='center'

const updateMotion=motionPanel(arena,()=>selected,()=>!!game)
function updateRoster(){
  updateMotion()
  el('roster').replaceChildren(...roster.map((entry,i)=>{
    const b=document.createElement('button')
    b.textContent=entry.name
    const role=document.createElement('small');role.textContent=entry.role;b.append(role)
    b.setAttribute('aria-pressed',String(i===selected))
    b.onclick=()=>{selected=i;updateRoster()}
    return b
  }))
  el('stats').replaceChildren(...(Object.keys(axes) as (keyof Levels)[]).map(key=>{
    const label=document.createElement('label');label.className='stat';label.textContent=axes[key]
    const range=document.createElement('input'),output=document.createElement('output')
    range.type='range';range.min='1';range.max='5';range.value=String(levels[selected][key])
    const update=()=>{
      const v=values(levels[selected])[key]
      output.value=(key==='power'?'×':'')+v.toFixed(2)+(key==='speed'?' m/s':key==='jump'?' m':key==='recovery'?' s':'')
    }
    range.oninput=()=>{levels[selected][key]=Number(range.value);update()}
    update();label.append(range,output);return label
  }))
  if(!game)void arena?.appearance(roster[selected].color,roster[selected].rig)
}
el('resetStats').onclick=()=>{levels[selected]={...roster[selected].levels};updateRoster()}
updateRoster()
function saveGuide(){
  try{
    if(control('saveGuide').checked)localStorage.setItem('shuttlemotion.guide',JSON.stringify(guide.quad))
    else localStorage.removeItem('shuttlemotion.guide')
  }catch{say('cameraStatus','Không thể lưu trên trình duyệt này')}
}
control('saveGuide').onchange=saveGuide
function resetCalibration(resetQuad:boolean){
  if(resetQuad)guide.quad=structuredClone(defaultQuad)
  rehearsals=new Set();depthNear=false;depthFar=false;nextCondition='center'
  filter.point=undefined;recognizer.reset();trackingStarted=false;goodSince=Infinity;bodyPresent=false;feetInside=false
  control('depth').checked=false;control('depth').disabled=true
  lastPose=-Infinity;lastUsable=-Infinity;trackingPause=!!game
  saveGuide()
}
function updatePanel(){
  updateMotion()
  el('cameraPanel').hidden=input!=='camera'||control('hideCamera').checked
  el('cameraPanel').classList.toggle('setup',!game||!trackingStarted)
  el('calibration').hidden=input!=='camera'
  el('sim').hidden=input==='sim'
  say('source',input==='sim'?'Mô phỏng · Bàn phím':input==='replay'?'Mô phỏng · Phát lại':control('equipment').checked?'Camera · Theo dõi vợt':'Camera · Chỉ cơ thể')
  say('help',input==='sim'?'Mũi tên di chuyển · F đánh cầu · Space nhảy · 1–6 chọn kỹ thuật':input==='replay'?'Phát lại tọa độ khớp':'Bước trong vùng đã căn chỉnh và đánh theo tín hiệu')
}
function cameraStatus(status:string){
  say('cameraStatus',status);say('camCaption',status)
}
const camera=new Camera(video,onPose,cameraStatus)
async function startCamera(device?:string){
  const request=++cameraOperation
  settings(true)
  input='camera';resetCalibration(false);updatePanel()
  const ok=await camera.start(device)
  if(request!==cameraOperation)return
  if(!ok){input='sim';trackingPause=false;updatePanel();return}
  try{
    const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')
    if(request!==cameraOperation)return
    el<HTMLSelectElement>('device').replaceChildren(...devices.map((d,i)=>new Option(d.label||'Camera '+(i+1),d.deviceId)))
    if(device)control('device').value=device
  }catch{ /* Default device remains active. */ }
}
el('camera').onclick=()=>void startCamera()
control('device').onchange=()=>void startCamera(control('device').value)
el('sim').onclick=()=>{
  cameraOperation++;camera.stop();recognizer.reset();recorder.clear()
  input='sim';trackingPause=false;pausedUntil=0;pendingMode=undefined
  cameraStatus('Camera đang tắt');updatePanel()
}
el('recalibrate').onclick=()=>{resetCalibration(true);updatePanel()}
control('hand').onchange=()=>{
  camera.hand=control('hand').value==='left'?'left':'right'
  if(game)game.hand=camera.hand==='left'?-1:1
  resetCalibration(false);updatePanel()
}
control('hideCamera').onchange=updatePanel
control('equipment').onchange=()=>{recognizer.reset();updatePanel()}
control('volume').oninput=()=>{audio.volume=Number(control('volume').value)}
el('importModel').onclick=async()=>{
  const model=control('model').files?.[0],meta=control('manifest').files?.[0]
  if(!model||!meta){say('racketStatus','Chọn tệp ONNX và manifest');return}
  try{await detector.load(model,meta)}catch(e){say('racketStatus',String(e))}
}
function onPose(sample:PoseFrame){
  if(input!=='camera')return
  if(projectedWidth && (projectedWidth!==sample.width||projectedHeight!==sample.height))resetCalibration(false)
  projectedWidth=sample.width;projectedHeight=sample.height
  void detector.sample(video,sample.captureMs)
  const frame={...sample,racket:detector.observation(sample)}
  if(frame.racket)lastRacket=frame.captureMs
  guide.frame=frame
  lastPose=frame.captureMs
  poseTimes.push(lastPose)
  poseTimes=poseTimes.filter(time=>lastPose-time<1500)
  const l=frame.landmarks
  bodyPresent=[11,12,23,24,29,30,31,32].every(i=>l[i]?.visibility>=.55)
  const project=homography(guide.quad)
  guide.feet=bodyPresent?[{x:1-(l[29].x+l[31].x)/2,y:(l[29].y+l[31].y)/2},{x:1-(l[30].x+l[32].x)/2,y:(l[30].y+l[32].y)/2}]:[]
  const feet=guide.feet.map(p=>project?.(p))
  feetInside=!!feet[0]&&!!feet[1]&&feet.every(p=>p&&Math.abs(p.x)<1.27&&p.y>-.32&&p.y<1.23)
  const usable=bodyPresent&&feetInside
  recognizer.serving=game?.mode==='serve'&&game.phase==='ready'
  recognizer.equipment=control('equipment').checked&&trackingStarted
  recognizer.lowImpact=control('impact').checked
  const preset=control('preset').value
  recognizer.preset=preset==='smash'||preset==='clear'||preset==='drop'?preset:undefined
  const events=usable?recognizer.update(frame):[]
  if(!usable)recognizer.reset()
  if(usable&&feet[0]&&feet[1]){
    const jumping=events.some(e=>e.kind==='jump')
    if(jumping)jumpUntil=frame.captureMs+(game?.airTime??.68)*1000
    const stable=filter.update(feet[0],feet[1],frame.captureMs<jumpUntil)
    if(stable){
      const width=control('compact').checked?3.4:2.55
      moveTarget={x:clamp(stable.x*width,-2.55,2.55),z:control('depth').checked?clamp(1.7+stable.y*3.95,1.5,5.9):3.65}
      depthFar ||= stable.y<.31;depthNear ||= stable.y>.77
      control('depth').disabled=!(depthFar&&depthNear)
      const wrist=l[camera.hand==='right'?16:15]
      const checks:Record<string,boolean>={center:Math.abs(stable.x)<.27,left:stable.x<-.41,right:stable.x>.41,
        reach:!!wrist&&wrist.visibility>.55&&wrist.y<Math.min(l[11].y,l[12].y)-.10,
        swingLeft:events.some(e=>e.kind!=='jump'&&e.direction<0),swingRight:events.some(e=>e.kind!=='jump'&&e.direction>0)}
      if(checks[nextCondition])rehearsals.add(nextCondition)
      nextCondition=conditions.find(key=>!rehearsals.has(key))??''
    }
    goodSince=Math.min(goodSince,frame.captureMs)
    lastUsable=frame.captureMs
    if(!nextCondition){
      if(!trackingStarted){trackingStarted=true;updatePanel()}
      if(pendingMode){const mode=pendingMode;pendingMode=undefined;start(mode)}
    }
  }else goodSince=Infinity
  if(game){
    currentCaptureTime=game.time-(performance.now()-frame.captureMs)/1000
    for(const event of events){
      if(game.paused||!trackingStarted||!usable)continue
      qualitySamples.push(performance.now()-event.captureMs)
      if(qualitySamples.length>500)qualitySamples.shift()
      if(event.kind==='jump')game.jump()
      else game.input({id:event.id,at:currentCaptureTime,shot:event.kind,lane:event.direction})
    }
  }
  recorder.add(frame,events)
  const status=!bodyPresent?'Mất dấu chân':!feetInside?'Lùi lại vào vùng tập':nextCondition?instructions[nextCondition]:control('equipment').checked&&frame.captureMs-lastRacket>300?'Chưa thấy vợt · Có thể chọn chỉ cơ thể':'Sẵn sàng'
  cameraStatus(status)
}
function start(mode:Mode){
  if(!arena)return
  if(input==='camera'&&!trackingStarted){pendingMode=mode;cameraStatus(instructions[nextCondition]??'Đợi nhận diện');return}
  const pace=Number(control('pace').value)
  game=new Drill(mode,levels[selected],42,camera.hand==='left'?-1:1,{
    pattern:control('pattern').value,pace,lead:Number(control('lead').value),rest:Number(control('rest').value),
    width:input==='camera'?1.57:2.03,limit:20,depth:input!=='camera'||control('depth').checked,
  })
  game.assist=control("assist").checked
  void arena.appearance(roster[selected].color,roster[selected].rig)
  manualPause=false;trackingPause=false;pausedUntil=0;pendingMode=undefined
  keys.clear();recognizer.reset();qualitySamples=[]
  control('pause').disabled=false;control('restart').disabled=false
  el('result').hidden=true
  document.body.classList.add('inDrill')
  settings(false)
  void audio.enable().then(()=>audio.environment(control("world").value==="4",false)).catch(()=>undefined)
  updatePanel()
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.onclick=()=>{
  start(b.dataset.mode as Mode)
  b.blur()
})
el('quick').onclick=()=>{start('defense');el('quick').blur()}
el('restart').onclick=()=>{if(game){recorder.clear();start(game.mode)}}
el('retry').onclick=()=>{if(game)start(game.mode)}
el('pause').onclick=()=>{manualPause=!manualPause;keys.clear();recognizer.reset()}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&game){manualPause=true;audio.environment(control("world").value==="4",true);game.pause(true);keys.clear();recognizer.reset()}
})
let eventId=0
window.addEventListener('keydown',e=>{
  if(!game||input!=='sim'||(e.target instanceof HTMLElement&&e.target.matches('input,select,textarea,summary'))||e.ctrlKey||e.metaKey)return
  if(e.target instanceof HTMLButtonElement&&e.code==='Space')return
  if(e.key.startsWith('Arrow')||e.code==='Space')e.preventDefault()
  keys.add(e.key)
  if(e.repeat)return
  if(e.code==='Space')game.jump()
  const shot=e.code==='KeyF'?(game.firstPerson?'serve':game.jumping?'smash':'drive'):strokes[Number(e.key)-1]
  if(shot)game.input({id:'key-'+ ++eventId,at:game.time,shot,lane:keys.has('ArrowLeft')?-1:keys.has('ArrowRight')?1:0})
})
window.addEventListener('keyup',e=>keys.delete(e.key))
window.addEventListener('blur',()=>keys.clear())
window.addEventListener('pagehide',()=>{camera.stop();detector.dispose()})
el('record').onclick=()=>{
  if(input!=='camera'){say('clipStatus','Bật camera để ghi tọa độ');return}
  recorder.start(guide.quad,control('label').value,control('direction').value)
}
el('stopRecord').onclick=()=>recorder.stop()
el('erase').onclick=()=>recorder.clear()
control('label').onchange=()=>{if(recorder.clip)recorder.clip.action=control('label').value}
control('direction').onchange=()=>{if(recorder.clip)recorder.clip.direction=control('direction').value}
el('json').onclick=()=>{if(recorder.clip)download('shuttlemotion.json',JSON.stringify(recorder.clip),'application/json')}
el('csv').onclick=()=>{if(recorder.clip)download('shuttlemotion.csv',csv(recorder.clip),'text/csv')}
control('replay').onchange=async()=>{
  const file=control('replay').files?.[0]
  if(!file)return
  try{
    if(file.size>40_000_000)throw Error('Tệp phát lại quá lớn')
    const check=new Heuristic();let count=0
    const frames=replay(await file.text(),frame=>{count+=check.update(frame).length})
    cameraOperation++;camera.stop();input='replay';game=undefined;document.body.classList.remove("inDrill");settings(true);trackingPause=false;manualPause=false
    el('result').hidden=true;control('pause').disabled=true;control('restart').disabled=true
    updatePanel()
    say('clipStatus',frames+' mẫu · '+count+' động tác khi phát lại')
  }catch(e){say('clipStatus',String(e))}
}
let then=performance.now()
let lastHud=0
let lastSwish=''
let previousFeedback=''
let previousPhase=''
let fps=60
function animate(now:number){
  const dt=Math.min(.25,(now-then)/1000)
  then=now
  if(dt>0)fps=fps*.96+(1/dt)*.04
  if(game){
    if(input==='camera'){
      if(now-lastUsable>440)trackingPause=true
      if(trackingPause&&trackingStarted&&now-lastUsable<200&&now-goodSince>700){
        trackingPause=false
        pausedUntil=now+1000
      }
      game.target=moveTarget
    }else if(input==='sim' && !game.paused){
      const x=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0)
      const z=(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0)
      game.target={x:clamp(game.target.x+x*dt*4,-2.58,2.58),z:clamp(game.target.z+z*dt*3,1.1,6.1)}
    }
    const paused=manualPause||trackingPause||now<pausedUntil||document.hidden
    if(game.paused!==paused){game.pause(paused);keys.clear();audio.environment(control('world').value==='4',paused)}
    game.tick(dt)
    if(game.swing&&lastSwish!==game.swing.id&&game.time>=game.swing.at-.11&&!game.paused){
      lastSwish=game.swing.id
      audio.swish(game.player.x)
    }
    const message=game.feedback
    if(message!==previousFeedback && message==='Chạm cầu') audio.play(true,game.player.x)
    if(previousPhase!==game.phase&&game.phase==='feed')audio.play(false)
    previousFeedback=message;previousPhase=game.phase
    if(now-lastHud>80){
      say('phase',modes[game.mode]+' · '+(game.firstPerson?'Góc nhìn thứ nhất':phases[game.phase]))
      el('legend').hidden=!control('forecast').checked||game.phase!=='feed'||game.paused
      say('score',game.mode==='practice'?'Tập tự do':game.returns+' hợp lệ · '+game.attempts+(game.mode==='defense'?' / 20':'')+' lượt')
      say('feedback',trackingPause?'Tạm dừng · Tìm lại vị trí':now<pausedUntil?'Chuẩn bị tiếp tục':manualPause?'Đang tạm dừng':feedback[message]??(message||(
        game.phase==='countdown'?String(Math.max(1,Math.ceil(3-game.time))):
        game.phase==='ready'?(game.firstPerson?'Đưa tay giữ cầu, thả rồi đánh thấp':game.cue.x<-.2?'Chuẩn bị bên trái':game.cue.x>.2?'Chuẩn bị bên phải':'Chuẩn bị giữa sân'):
        game.phase==='feed'?(game.canReceive?(input==='sim'?(game.jumping?'F · Đập ngay':'F · Đánh ngay'):'Vung vợt ngay'):game.swing&&game.time<game.swing.at?'Đang đón cầu':'Đón cầu'):'Về giữa sân')))
      say('pause',manualPause?'Tiếp tục':'Tạm dừng')
      if(game.phase==='results'&&el('result').hidden){
        el('result').hidden=false
        const rate=Math.round(game.returns/Math.max(1,game.attempts)*100)
        const average=game.response.length?Math.round(game.response.reduce((a,b)=>a+b,0)/game.response.length*1000)+' ms':'—'
        say('summary',game.returns+'/'+game.attempts+' hợp lệ · '+rate+'% · Chuỗi '+game.best+' · Vùng '+game.lanes.size+'/3 · '+average)
        say('misses',Object.entries(game.misses).map(([reason,n])=>(feedback[reason]??reason)+' ×'+n).join(' · '))
      }
    }
  }
  if(now-lastHud>80){
    guide.debug=control('debug').checked
    el('metrics').hidden=!guide.debug
    if(guide.debug){
      const sorted=[...qualitySamples].sort((a,b)=>a-b)
      const percentile=(p:number)=>sorted.length?Math.round(sorted[Math.floor((sorted.length-1)*p)])+' ms':'—'
      say('metrics',Math.round(fps)+' FPS · '+Math.round(poseTimes.length/1.5)+' Hz\n'+recognizer.phase+' · p50 '+percentile(.5)+' · p95 '+percentile(.95)+'\n'+(game?'x '+game.player.x.toFixed(2)+' → '+game.target.x.toFixed(2):''))
    }
    say('checklist',rehearsals.size+'/6 · '+(nextCondition?instructions[nextCondition]:'Sẵn sàng')+(control('depth').disabled?' · Chỉ bước ngang':' · Đã thử gần và xa'))
    if(recorder.clip)say('clipStatus',recorder.clip.frames.length+' mẫu · '+recorder.clip.predictions.length+' dự đoán'+(recorder.active?' · Đang ghi':''))
    lastHud=now
  }
  if(input==='camera' && !el('cameraPanel').hidden)guide.draw()
  arena?.render(game,reduced.checked)
  requestAnimationFrame(animate)
}
control('world').dispatchEvent(new Event('change'))
updatePanel()
requestAnimationFrame(animate)


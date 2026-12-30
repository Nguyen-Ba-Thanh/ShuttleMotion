import './ui/style.css'
import './ui/live.css'
import './ui/coach.css'
import './ui/studio.css'
import {baseOf,type Technique} from './coach/technique'
import {labTemplate} from './ui/coachTemplate'
import {coaching,hotkey} from './ui/coach'
import {labels} from './coach/analysis'
import {liveTemplate} from './ui/liveTemplate'
import {openClub} from './ui/live'
import {Duel} from './sim/duel'
import {Room} from './net/room'
import {presentation} from './gestures/service'
import {menu,celebrate,Scoreboard} from './ui/competition'
import {CourtSetup,steps} from './calibration/setup'
import {CourtControl,orient,seen} from './calibration/play'
import {Recovery} from './calibration/recovery'
import {impactCue} from './render/smash'
import {motionPanel} from './ui/motion'
import { template } from './ui/template'
import { Arena } from './render/arena'
import { Effects } from './audio/effects'
import { Drill, type Shot, type Mode, type DropFeed } from './sim/drill'
import { clamp } from './sim/court'
import { roster, values, type Levels } from './sim/profiles'
import {LiveTracker} from './motion/live'
import { Camera } from './vision/camera'
import {FaceReadout} from './vision/face'
import { RacketDetector } from './vision/racket'
import {PrivateRacket} from './vision/private'
import type { PoseFrame } from './vision/types'
import { Guide } from './calibration/guide'
import { defaultQuad, FootFilter, homography, type Quad } from './calibration/mapping'
import { Heuristic } from './gestures/recognizer'
import { csv, download, Recorder, replay } from './dataset/recording'

document.querySelector('#app')!.innerHTML=template+liveTemplate+labTemplate
if(import.meta.env.MODE==='demo'){
 document.querySelector('#importModel')!.closest('details')!.hidden=true
 document.querySelector('#record')!.closest('section')!.hidden=true
}
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const control=(id:string)=>el<HTMLInputElement>(id)
const say=(id:string,message:string)=>{if(el(id).textContent!==message)el(id).textContent=message}
const video=el<HTMLVideoElement>('video')
const privateVision=import.meta.env.VITE_PRIVATE_RACKET==='1'&&import.meta.env.VITE_PAGES!=='1'?new PrivateRacket():undefined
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
control('assist').onchange=()=>{if(game)game.assist=!!game.focus||control('assist').checked}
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
 el('settings').hidden=!open
 el('options').hidden=open
 el('exitMatch').hidden=!game
 sections[0].hidden=!!game
 say('quick',game?'Trở lại sân':'Vào sân · Phòng thủ')
 say('closeSettings', '×')
 el('closeSettings').title=game?'Trở lại sân (Esc)':'Đóng thiết lập (Esc)'
 if(game){
  manualPause=open
  keys.clear()
  recognizer.reset()
  if(open)game.pause(true)
 }
 updatePanel()
}
el('closeSettings').onclick=()=>{settings(false);el('stage').focus({preventScroll:true})}
el('options').onclick=()=>{settings(true);el('closeSettings').focus({preventScroll:true})}
window.addEventListener('keydown',event=>{
 if(document.querySelector('dialog[open]'))return
 if(event.key==='Escape'&&event.target===el('message')){el('stage').focus();return}
 if(event.key==='Escape'&&!event.repeat&&!document.fullscreenElement){
  if(!el('settings').hidden)el('closeSettings').click()
  else if(mirror)el('mirror').click()
  else el('options').click()
 }
})
const drawer=document.querySelector<HTMLElement>('.drawerScroll')!
const sections=[...document.querySelectorAll<HTMLButtonElement>('[data-section]')]
const cameraTab=sections.find(b=>b.dataset.section==='vision')!
function highlightSection(){
 const y=drawer.getBoundingClientRect().top+55
 const bottom=drawer.scrollHeight-drawer.clientHeight-drawer.scrollTop<2&&drawer.scrollTop>1
 const active=bottom?sections.at(-1):sections.filter(b=>el(b.dataset.section!).getBoundingClientRect().top<=y).at(-1)??sections[0]
 for(const b of sections)b.setAttribute('aria-current',String(b===active))
}
for(const b of sections)b.onclick=()=>{
 const item=el(b.dataset.section!)
 drawer.scrollTop+=item.getBoundingClientRect().top-drawer.getBoundingClientRect().top
 highlightSection()
}
drawer.onscroll=highlightSection
highlightSection()
const recognizer=new Heuristic()
let serveStart=-1,serveCapture=0
let pendingServe:Drill|undefined
const serviceReady=(g?:Drill)=>!!g&&g.phase==='ready'&&(g.mode==='serve'||g.servingNow)
const recorder=new Recorder()
const filter=new FootFilter()
let recovery=new Recovery()
let game:Drill|undefined
let input:'sim'|'camera'|'replay'='sim'
let board:Scoreboard|undefined
const room=new Room(limit=>playSingles(limit,-1),text=>say('roomState',text),()=>{
 if(board?.duel.winner===-1){
  lobby()
  ;(el('online') as HTMLDetailsElement).open=true
 }
},()=>input==='camera'?'camera':'keyboard')
const onlinePlayer=()=>board?.duel.level===-1&&!room.viewer
let studioCamera=false
const lab=coaching((shot,feed)=>{
 if(input==='replay')el('sim').click()
 if(canStart())start(shot==='serve'?'serve':'defense',undefined,shot,undefined,feed)
},()=>input==='camera',()=>board?.duel.level===-1||room.viewer,()=>({arena,color:roster[selected].color}),{
 async openCamera(){
  if(onlinePlayer()||room.viewer)return false
  studioCamera=true
  const ok=await camera.start(control('device').value||undefined)
  if(!ok)studioCamera=false
  return ok
 },
 stopCamera(){
  if(studioCamera){studioCamera=false;camera.stop();cameraStatus('Camera đang tắt')}
 },
 play(item){
  if(input!=='sim')el('sim').click()
  start('defense',undefined,baseOf(item.kind),item)
 }
})
const coach=lab.session
function canEnterRoom(){
 if(input==='replay')el('sim').click()
 if(mirror){mirror=false;updatePanel()}
 if(input==='camera'&&(!(video.srcObject instanceof MediaStream)||!video.srcObject.active||!trackingStarted)){
  settings(true);cameraTab.click()
  say('inputHint','Cần bật camera và đứng trong khung trước khi vào phòng.')
  return false
 }
 return canStart()
}
function canStart(){
 if(!needsSetup())return true
 mirror=false;control('hideCamera').checked=false;settings(true);cameraTab.click()
 return false
}
function playSingles(limit:number,level:number){
 if(!arena||(!(level<0&&room.viewer)&&!(level<0?canEnterRoom():canStart())))return
 if(input==='replay')el('sim').click()
 const side=level<0?room.side:0
 const duel=new Duel(levels[selected],limit,level,Math.floor(Math.random()*4294967296))
 start('practice',new Scoreboard(duel,side,level<0&&room.viewer))
 return duel
}
menu(room,playSingles,canEnterRoom)
const survey=openClub(room,canEnterRoom,lobby,(count,cheer)=>arena?.stand.update(count,cheer))
const skills:Partial<Record<string,Shot>>={KeyA:'smash',KeyS:'clear',KeyD:'drop',KeyW:'drive',KeyQ:'lift',KeyE:'serve'}
const keyboardHelp='Mũi tên di chuyển · F tự chọn · Space nhảy · A đập · S phông · D bỏ nhỏ/hãm · W tạt · Q nâng · E giao'
function keyGuide(){
 const list=coach.skills
 return keyboardHelp+(list.length&&!onlinePlayer()?' · '+list.map(s=>s.key).join('/')+' kỹ năng riêng':' · J / L ngắm')
}
function command(shot:Shot|'jump',aim=0,age=0,depth=0,power=1,capture?:number,custom?:Technique){
 if(!game||game.paused||room.viewer)return
 const before=game.swing?.id
 const local=board?.duel.level!==-1&&input!=='replay'
 if(shot!=='jump'&&game.focus&&capture!==undefined)shot=game.focus
 if(custom&&(!local||input!=='sim'||game.phase!=='feed'||!coach.enabled||!game.canRevise))return
 const skill=local&&!custom&&shot!=='jump'?coach.modifier(shot):undefined
 if(board){
    if(board.side===1)room.hit(shot,aim,depth,power)
    else board.duel.command(0,shot,aim,age,depth,power,skill,custom)
  }else if(shot==='jump')game.jump(aim,depth)
 else game.input({id:'command-'+ ++eventId,at:game.time-age,shot,power,lane:aim,skill,custom})
 if(local&&shot!=='jump'&&game.swing&&game.swing.id!==before){
   if(custom)coach.interrupt()
   else coach.bind(game.swing,game.swing.shot==='serve'?'serve':shot,capture)
 }
}
let selected=0
const levels=roster.map(entry=>({...entry.levels}))
let manualPause=false
let trackingPause=false
let pausedUntil=0
let cameraLag=.105
let lastPose=-Infinity
let lastUsable=-Infinity
let goodSince=Infinity
let lastRacket=-Infinity
let setup=new CourtSetup()
let trackingStarted=false
const movement=new CourtControl()
let rawPose:PoseFrame|undefined
let paceEdited=false
control('pace').onchange=()=>{
 paceEdited=true
 if(game)game.settings.pace=Number(control('pace').value)
}

let cameraOperation=0
let moveTarget={x:0,z:3.65}
let jumpUntil=0
let qualitySamples:number[]=[]
let poseTimes:number[]=[]
let projectedWidth=0,projectedHeight=0
const keys=new Set<string>()
const reduced=control('reduced')
reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
const faceReadout=new FaceReadout()
const detector=new RacketDetector(status=>{
  say('racketStatus',status)
  say('autoRacket',status==='Mô hình vợt đã tải'?(detector.five?'Vợt 5 điểm · Đã bật':'Mô hình riêng · Đã bật'):status)
  control('equipment').disabled=status!=='Mô hình vợt đã tải'
  camera.outline=control('equipment').disabled
  if(control('equipment').disabled){
    control('equipment').checked=false
    say('racketReadout','')
  }
  updatePanel()
},value=>say('racketReadout',value))
const tracker=new LiveTracker()
let mirror=false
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
function needsSetup(){return input==='camera'&&control('floorSetup').checked&&!setup.ready}
const milestones=steps.map(()=>el('stepList').appendChild(document.createElement('li')))
function syncSetup(){
 const full=control('floorSetup').checked
 el('stepsPanel').hidden=!full
 el('setupIntro').hidden=full
 el('cameraPractice').hidden=el('quickHint').hidden=full&&setup.ready
 control('depth').disabled=!full||!setup.ready
 control('guided').disabled=full&&!setup.ready
 say('guided',!full?'Toàn sân · Bắt đầu 6 bước':setup.ready?'Vào sân · Tập tự do':'Đang căn toàn sân')
 el('cameraPanel').classList.toggle('deep',full&&control('depth').checked)
 guide.goal=full?setup.target:undefined
 if(input==='camera'&&!game) say('quick',needsSetup()?'Hoàn tất 6 bước trước':'Vào sân · Phòng thủ')
 if(!full)return
 const count=setup.ready?'Hoàn tất 6/6':'Bước '+(setup.step+1)+'/6'
 say('setupNumber',count+' · '+(movement.back?'Quay lưng':'Đối diện'))
 say('setupPrompt',setup.instruction)
 say('checklist',count+' · '+setup.instruction)
 say('stepHint',setup.hint)
 el<HTMLProgressElement>('setupHold').value=setup.progress
 for(const [i,item] of milestones.entries()){
  const label=(setup.step>i?'✓ ':i+1+' ')+steps[i]
  if(item.textContent!==label)item.textContent=label
  item.classList.toggle('done',i<setup.step)
  item.setAttribute('aria-current',i===setup.step?'step':'false')
 }
}
control('depth').onchange=()=>{
 if(game&&input==='camera')game.settings.depth=control('depth').checked&&setup.ready
 syncSetup()
}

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
  coach.interrupt()
  tracker.reset()
  faceReadout.reset();el('rimCue').hidden=true
  movement.reset();moveTarget={x:0,z:3.65};rawPose=undefined
  cameraLag=.105
  jumpUntil=0
  guide.frame=undefined
  guide.feet=[]
  if(resetQuad)guide.quad=structuredClone(defaultQuad)
  setup=new CourtSetup()
  if(game&&input==='camera')game.settings.depth=false
  filter.point=undefined;recognizer.reset();trackingStarted=false;goodSince=Infinity
  control('depth').checked=false
  syncSetup()
  lastPose=-Infinity;lastUsable=-Infinity;trackingPause=!!game
  saveGuide()
}
function updatePanel(){
  lab.status()
  updateMotion()
  const locked=onlinePlayer()||room.viewer
  const cam=input==='camera'
  el('chooseKeys').setAttribute('aria-pressed',String(input==='sim'))
  el('chooseCamera').setAttribute('aria-pressed',String(cam))
  control('chooseKeys').disabled=locked
  control('chooseCamera').disabled=locked
  control('mirror').disabled=control('replay').disabled=locked
  control('camera').disabled=control('device').disabled=locked&&!cam
  say('sim',locked?'Tắt camera và rời trận':'Dùng bàn phím')
  el('stopCamera').title=locked?'Tắt camera và rời trận':'Tắt camera'
  el('stopCamera').setAttribute('aria-label',el('stopCamera').title)
  say('inputHint',room.viewer?'Bạn đang xem trận.':locked?'Đã khóa điều khiển · Rời trận để đổi chế độ.':cam?'Điều khiển bằng cơ thể · Chọn Căn chỉnh để thiết lập.':'Phòng online chỉ ghép người cùng cách điều khiển.')
  if(input!=='camera'){mirror=false;tracker.reset()}
  document.body.classList.toggle('mirroring',mirror)
  guide.mirror=mirror
  guide.showFloor=control('floorSetup').checked
  const aligning=input==='camera'&&guide.showFloor&&!mirror&&!el('settings').hidden&&(!game||!setup.ready)
  guide.inMatch=input==='camera'&&!mirror&&!!game&&!aligning
  syncSetup()
  el('courtStrip').hidden=!guide.inMatch
  if(!guide.inMatch)el('airCue').hidden=true
  el('centerMe').hidden=!guide.inMatch||guide.showFloor
  document.body.classList.toggle('withCamera',input==='camera'&&!control('hideCamera').checked)
  document.body.classList.toggle('calibrating',aligning)
  say('openCamera',input==='camera'?'Căn chỉnh':'Bật camera')
  el('cameraPanel').classList.toggle('compact',guide.inMatch)
  el('mirror').setAttribute('aria-pressed',String(mirror))
  say('mirror',mirror?'Rời gương':'Gương 3D')
  el('mirrorInfo').hidden=el('mirrorHelp').hidden=!mirror
  control('poseMode').disabled=mirror
  el('cameraPanel').hidden=input!=='camera'||control('hideCamera').checked
  el('setupBanner').hidden=!aligning
  el('cameraPanel').classList.toggle('setup',aligning)
  document.body.classList.toggle('aligning',input==='camera'&&aligning)
  el('calibration').hidden=input!=='camera'
  el('sim').hidden=input==='sim'
  say('source',input==='sim'?'Mô phỏng · Bàn phím':input==='replay'?'Mô phỏng · Phát lại':control('equipment').checked?'Camera · Theo dõi vợt':'Camera · Chỉ cơ thể')
  if(mirror){
    say('source','Camera · Gương 3D')
    say('help','Nâng tay cầm vợt để thử. Chọn Tập tự do với camera để chơi.')
    return
  }
  if(input==='camera'&&control('poseMode').value==='live')say('source',detector.five&&!control('equipment').disabled?'Camera · Vợt 5 điểm':'Camera · Bám cơ thể')
  say('help',input==='sim'?keyGuide():input==='replay'?'Phát lại tọa độ khớp':'Bước hoặc nghiêng người · Vung tay hoặc F · Nhún rồi bật hoặc Space')
}
let cameraError=''
function cameraStatus(status:string){
  cameraError=status
  say('cameraStatus',status);say('camCaption',status)
}
const camera=new Camera(video,onPose,cameraStatus,time=>{
  // Use the previous wrist only to choose the search region. Both workers see this frame.
  if(input!=='camera'||el<HTMLDialogElement>('lab').open)return
  void detector.sample(video,time,rawPose)
  if(!room.viewer&&!game?.paused)void privateVision?.sample(video,time,rawPose)
})
async function startCamera(device?:string){
  if(room.viewer||onlinePlayer()&&room.mode!=='camera')return
  privateVision?.stop()
  const request=++cameraOperation
  input='camera'
  control('hideCamera').checked=false
  if(!paceEdited)control('pace').value='1.14'
  if(game){
    game.cameraControl=true
    game.minimumApproach=.16
    game.settings.width=1.57
    game.settings.depth=false
    game.settings.pace=Number(control('pace').value)
  }
  resetCalibration(false);settings(true)
  const ok=await camera.start(device)
  if(request!==cameraOperation)return
  if(!ok){
    const error=cameraError
    el('sim').click();cameraStatus(error)
    say('inputHint',error+' · Đang dùng bàn phím.')
    return
  }
  if(import.meta.env.MODE==='demo'&&import.meta.env.VITE_PAGES!=='1')say('autoRacket','Đang tìm viền vợt · Nét đứt là ước lượng')
  else void detector.builtIn()
  try{
    const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')
    if(request!==cameraOperation)return
    el<HTMLSelectElement>('device').replaceChildren(...devices.map((d,i)=>new Option(d.label||'Camera '+(i+1),d.deviceId)))
    if(device)control('device').value=device
  }catch{ /* Default device remains active. */ }
}
el('chooseKeys').onclick=()=>{if(input!=='sim')el('sim').click()}
el('chooseCamera').onclick=()=>{
 if(input==='camera'&&video.srcObject){cameraTab.click();return}
 mirror=false
 void startCamera()
}
el('camera').onclick=()=>{mirror=false;void startCamera()}
el('openCamera').onclick=()=>{
 if(input!=='camera')void startCamera()
 else settings(true)
 cameraTab.click()
}
el('jointToggle').onclick=()=>{
 guide.joints=!guide.joints
 el('jointToggle').setAttribute('aria-pressed',String(guide.joints))
}
el('swapCorner').onclick=()=>el('cameraPanel').classList.toggle('opposite')
el('zoomCam').onclick=()=>el('cameraPanel').classList.toggle('large')
el('stopCamera').onclick=()=>el('sim').click()
el('leaveMirror').onclick=()=>el('mirror').click()
el('mirror').onclick=()=>{
  mirror=!mirror
  if(mirror){
    control('poseMode').value='live'
    control('hideCamera').checked=false
    if(input!=='camera'||!video.srcObject){void startCamera();return}
    settings(true)
  }
  recognizer.reset()
  updatePanel()
}
control('poseMode').onchange=updatePanel
control('device').onchange=()=>void startCamera(control('device').value)
el('sim').onclick=()=>{
  if(onlinePlayer()&&room.mode==='camera')lobby()
  recovery.cancel()
  cameraOperation++;camera.stop();privateVision?.stop();recognizer.reset();recorder.stop()
  detector.dispose();camera.outline=true;control('equipment').checked=false;control('equipment').disabled=true
  cameraError='';say('racketStatus','Chưa có mô hình vợt');say('autoRacket','Vợt 5 điểm · Đang chuẩn bị')
  guide.frame=undefined;guide.feet=[];guide.athlete=undefined
  poseTimes=[];lastRacket=-Infinity
  if(!paceEdited)control('pace').value='1'
  if(game){
    game.cameraControl=false;game.minimumApproach=0;game.target={x:game.player.x,z:game.player.z}
    game.settings.width=2.03;game.settings.depth=true;game.settings.pace=Number(control('pace').value)
  }
  coach.interrupt()
  input='sim';trackingPause=false;pausedUntil=0
  cameraStatus('Camera đang tắt');updatePanel()
}
el('recalibrate').onclick=()=>{resetCalibration(true);updatePanel()}
function chooseCourt(full:boolean){
 mirror=false
 control('floorSetup').checked=full
 if(full){control('positionMode').value='auto';control('hideCamera').checked=false}
 resetCalibration(false)
 settings(true)
 cameraTab.click()
}
el('guided').onclick=()=>{
 if(!control('floorSetup').checked){chooseCourt(true);return}
 if(setup.ready)start('practice')
}
el('cameraPractice').onclick=()=>{
 if(control('floorSetup').checked&&!setup.ready)chooseCourt(false)
 start('practice')
}
el('mirrorPlay').onclick=()=>start('practice')
el('centerMe').onclick=()=>{
  movement.reset();filter.point=undefined;recognizer.reset()
  trackingPause=true;lastUsable=-Infinity;goodSince=Infinity
  el('stage').focus({preventScroll:true})
}
const area=()=>({width:control('floorWidth').valueAsNumber,length:control('floorLength').valueAsNumber})
const validArea=()=>Object.values(area()).every(n=>Number.isFinite(n)&&n>=1&&n<=12)
function spaceAdvice(){
 const gain=Number(control('stepGain').value)
 say('gainValue',gain+'×')
 const {width,length}=area()
 const target=Math.ceil(10*Math.max(5.1/width,5.3/length))/10
 control('fitArea').disabled=!validArea()
 say('fitArea',validArea()?'Dùng '+clamp(target,1,4)+'×':'Kiểm tra số đo')
 say('areaAdvice',!validArea()?'Nhập hai kích thước từ 1 đến 12 m.':
  'Toàn sân · Bước 1 m ≈ '+gain+' m trong game. Cần khoảng '+(5.1/gain).toFixed(1)+' × '+(5.3/gain).toFixed(1)+' m để đi hết vùng điều khiển, cộng khoảng trống vung vợt.'+
  (target>gain?' Vùng nhỏ · Tăng độ nhạy hoặc đổi chỗ tập.':''))
}
for(const id of ['stepGain','floorWidth','floorLength'])control(id).oninput=spaceAdvice
el('scaleOne').onclick=()=>{control('stepGain').value='1';spaceAdvice()}
el('fitArea').onclick=()=>{
 const {width,length}=area()
 control('stepGain').value=String(clamp(Math.ceil(10*Math.max(5.1/width,5.3/length))/10,1,4));spaceAdvice()
}
spaceAdvice()
for(const id of ['floorSetup','facing','positionMode'])control(id).onchange=()=>{
 if(id==='floorSetup'){chooseCourt(control(id).checked);return}
 if(id==='positionMode'&&control('positionMode').value==='upper')control('floorSetup').checked=false
 if(control('floorSetup').checked)control('positionMode').value='auto'
 resetCalibration(false);updatePanel()
}
control('hand').onchange=()=>{
  camera.hand=control('hand').value==='left'?'left':'right'
  if(game)game.hand=camera.hand==='left'?-1:1
  lab.reset();coach.select(coach.slot,camera.hand)
  resetCalibration(false);updatePanel()
}
control('hideCamera').onchange=updatePanel
control('equipment').onchange=()=>{recognizer.reset();updatePanel()}
control('volume').oninput=()=>{audio.volume=Number(control('volume').value)}
control('model').onchange=()=>{
  const pair=[...control('model').files??[]].some(file=>/\.json$/i.test(file.name))
  el('manifestLabel').hidden=el('manifest').hidden=pair
}
el('importModel').onclick=async()=>{
  const files=[...control('model').files??[]]
  const model=files.find(file=>/\.onnx$/i.test(file.name))
  const meta=files.find(file=>/\.json$/i.test(file.name))??control('manifest').files?.[0]
  if(!model||!meta){say('racketStatus','Chọn tệp ONNX và manifest');return}
  try{
    await detector.load(model,meta)
    el('pilotInfo').hidden=!detector.wristModel
  }catch(e){say('racketStatus',String(e))}
}
function onPose(sample:PoseFrame){
  if(studioCamera){
   if(el<HTMLDialogElement>('lab').open)lab.observe(orient(sample,control('facing').value==='back'))
   return
  }
  if(input!=='camera')return
  if(projectedWidth && (projectedWidth!==sample.width||projectedHeight!==sample.height))resetCalibration(false)
  projectedWidth=sample.width;projectedHeight=sample.height
  const ai=privateVision?.observation(sample)??detector.observation(sample)
  const raw={...sample,racket:ai?.points?ai:sample.racket??ai}
  rawPose=raw
  const gain=Number(control('stepGain').value)
  const before=movement.back
  const manual=control('floorSetup').checked
  const facing=manual&&setup.step>0?(movement.back?'back':'front'):control('facing').value
  const position=movement.read(raw,facing,gain,sample.captureMs<jumpUntil,control('positionMode').value==='upper')
  if(before!==movement.back){coach.interrupt();tracker.reset();recognizer.reset();filter.point=undefined;goodSince=Infinity}
  const frame=position?.frame??orient(raw,movement.back)
  if(el<HTMLDialogElement>('lab').open){lab.observe(frame);return}
  el('cameraPanel').classList.toggle('rear',movement.back)
  const face=movement.back?'Quay lưng':'Đối diện'
  if(frame.racket)lastRacket=frame.captureMs
  guide.frame=frame
  if(position)tracker.push(frame)
  const reading=faceReadout.read(frame)
  el('rimCue').hidden=!reading
  if(reading){
    say('rimCue',reading.cue||'Mép vợt · '+reading.angle+'°')
    say('autoRacket',(ai?'AI · 5 điểm':sample.racket?'Thấy viền vợt':'5 điểm')+' · Nghiêng '+reading.angle+'° · '+reading.cue)
  }else if(detector.five&&!control('equipment').disabled)say('autoRacket','Vợt 5 điểm · Để cổ tay, hông và cả mặt vợt trong ảnh. Nét đứt là ước lượng.')
  else if(import.meta.env.MODE==='demo'&&camera.outline&&!detector.five)say('autoRacket','Ước lượng từ tay · Để cả khung vợt trên nền tương phản.')
  lastPose=frame.captureMs
  const age=(performance.now()-lastPose)/1000
  if(input==='camera')survey.pose(!!position,!!ai?.points,age*1000)
  cameraLag=clamp(cameraLag*.84+age*.16,.055,.2)
  poseTimes.push(lastPose)
  poseTimes=poseTimes.filter(time=>lastPose-time<1500)
  const l=frame.landmarks
  const hand=l[camera.hand==='right'?16:15]
  const full=position?.full
  const project=homography(guide.quad)
  guide.feet=full?[{x:1-(l[29].x+l[31].x)/2,y:(l[29].y+l[31].y)/2},{x:1-(l[30].x+l[32].x)/2,y:(l[30].y+l[32].y)/2}]:[]
  const feet=guide.feet.map(p=>project?.(p))
  const inZone=feet.length===2&&feet.every(p=>p&&Math.abs(p.x)<1.27&&p.y>-.32&&p.y<1.23)
  if(mirror){
    cameraStatus(!position?'Để hai vai trong khung':face+' · '+(full?'Toàn thân':'Thân trên'))
    return
  }
  const usable=position?.inside&&position.settled&&(!manual||inZone&&validArea())
  const calibrating=manual&&!setup.ready&&!el('settings').hidden
  if(!usable||game?.paused)recovery.cancel()
  if(!usable&&calibrating)setup.interrupt()
  recognizer.playing=!!game||calibrating
  recognizer.serving=!calibrating&&serviceReady(game)&&!room.viewer
  if(arena)arena.hands=usable&&recognizer.serving?presentation(frame):undefined
  recognizer.incoming=game?.phase==='feed'&&game.flight?
    {high:game.flight.p.y>2.04,z:game.cue.z,jumping:game.jumping}:undefined
  recognizer.equipment=!calibrating&&control('equipment').checked&&!!game
  recognizer.lowImpact=control('impact').checked
  const preset=control('preset').value
  recognizer.preset=preset==='smash'||preset==='clear'||preset==='drop'?preset:undefined
  const events=usable&&(calibrating||!game?.paused)?recognizer.update(frame):[]
  if(!usable)recognizer.reset()
  if(usable){
    const jumping=events.some(e=>e.kind==='jump')
    const stable=feet[0]&&feet[1]&&inZone?filter.update(feet[0],feet[1],jumping||frame.captureMs<jumpUntil):undefined
    if(calibrating&&stable&&Math.abs(feet[0]!.y-feet[1]!.y)<.28){
      const raised=seen(hand)&&hand.y<Math.min(l[11].y,l[12].y)-.06
      const swing=events.find(e=>e.kind!=='jump')?.direction??0
      setup.sample(lastPose,stable,movement.back,raised,swing)
      if(setup.ready){
        celebrate('Đã mở toàn sân · 6/6')
        control('depth').checked=true
        if(game)game.settings.depth=true
        recognizer.reset()
        updatePanel()
      }
    }
    else if(calibrating)setup.interrupt()
    const mapped=manual&&stable&&setup.ready?setup.map(stable,gain,area()):undefined
    const lane=mapped?mapped.x/1.57:position.x
    if(!jumping&&lastPose>=jumpUntil){
      if(game&&!game.paused)recovery.sample(lastPose,lane)
      moveTarget={x:clamp(lane*1.57,-2.55,2.55),z:control('depth').checked&&mapped?mapped.z:3.65}
    }
    if(lastPose-lastUsable>440)goodSince=lastPose
    goodSince=Math.min(goodSince,lastPose)
    lastUsable=lastPose
    trackingStarted=true
  }else goodSince=Infinity
  if(game&&!game.paused&&usable&&(!manual||setup.ready)){
    game.target=moveTarget
    if(board?.duel.level!==-1&&!room.viewer&&game.phase!=='results')coach.push(frame)
    for(const event of events){
      qualitySamples.push(performance.now()-event.captureMs)
      if(qualitySamples.length>500)qualitySamples.shift()
      if(event.kind==='serve'&&serviceReady(game)){
        if(!pendingServe){serveStart=performance.now();serveCapture=event.captureMs;pendingServe=game}
      }else if(event.kind==='jump'){
        const forward=moveTarget.z-game.player.z
        command('jump',event.direction,0,Math.abs(forward)>.22?Math.sign(forward):0)
        if(game.jumping)jumpUntil=lastPose+game.airTime*1000
      }else if(game.awaitingSwing||game.phase==='ready'){
        command(game.jumping&&event.kind!=='drop'&&event.kind!=='clear'?'smash':event.kind,board?faceReadout.aim(event.captureMs,event.direction):event.direction,clamp(age,0,.20),0,event.power,event.captureMs)
      }
    }
  }
  recorder.add(frame,events)
  const status=!position?'Để hai vai trong khung':!position.inside?'Về giữa khung':manual&&!full?'Lùi lại để thấy cả hai chân':manual&&!inZone?'Đưa hai chân vào vùng tập':
    !position.settled?'Đứng giữa khung':manual&&(!game||!setup.ready)?setup.instruction:
    !seen(hand)?(onlinePlayer()?'Đưa tay vào khung':'Đưa tay vào khung · F'):recognizer.equipment&&lastPose-lastRacket>300?'Chưa thấy vợt':
    face+' · '+(full?'Toàn thân':'Thân trên')
  cameraStatus(status)
}
function start(mode:Mode,competition?:Scoreboard,focus?:Shot,lesson?:Technique,feed:DropFeed='high'){
  if(!arena)return
  if(!competition?.viewer&&needsSetup()){
    mirror=false;control('hideCamera').checked=false
    settings(true);cameraTab.click();return
  }
  if(mirror){mirror=false;recognizer.reset();updatePanel()}
  const pace=Number(control('pace').value)
  recovery=new Recovery()
  if(competition?.duel.level!==-1)room.close()
  board=competition
  lab.reset()
  el('matchHud').hidden=!board
  el('practiceHud').hidden=!!board
  const coachHud=el(board?'matchHud':'practiceHud')
  coachHud.append(el('activeLesson'),el('labCue'))
  const online=board?.duel.level===-1
  survey.begin(competition?.viewer?'viewer':online?'pvp':board?'bot':'training',input,Number(control('world').value),board?.duel.limit??0)
  el('restart').hidden=el('retry').hidden=online
  say('resultHeading','Hoàn thành bài tập')
  el('refineSkill').hidden=el('skillReport').hidden=true
  say('retry',board?'Đấu lại':'Tập lại')
  game=board?board.duel.sides[board.side]:new Drill(mode,levels[selected],42,camera.hand==='left'?-1:1,{
    pattern:control('pattern').value,pace,lead:Number(control('lead').value),rest:Number(control('rest').value),
    width:input==='camera'?1.57:2.03,limit:20,depth:input!=='camera'||control('depth').checked,
  })
  game.hand=camera.hand==='left'?-1:1
  if(focus){
   game.focus=focus
   game.lesson=lesson
   game.dropFeed=feed
   Object.assign(game.settings,{pattern:'center',depth:false,pace:.9,limit:6,rest:1.1})
   say('resultHeading',(lesson?.name??labels[focus])+' · Kết quả 6 lượt')
  }
  if(!online&&!room.viewer)game.outcome=(s,valid)=>coach.finish(s,valid)
  game.assist=!!focus||control("assist").checked
  game.cameraControl=input==='camera'
  game.minimumApproach=game.cameraControl?.16:0
  if(board)game.settings.depth=input!=='camera'||control('depth').checked
  void arena.appearance(roster[selected].color,roster[selected].rig)
  manualPause=false;trackingPause=input==='camera'&&performance.now()-lastUsable>440;pausedUntil=0
  keys.clear();recognizer.reset();qualitySamples=[]
  control('pause').disabled=false;control('restart').disabled=false
  el('result').hidden=true
  document.body.classList.add('inDrill')
  settings(false)
  el('stage').focus({preventScroll:true})
  void audio.enable().then(()=>audio.environment(control("world").value==="4",false)).catch(()=>undefined)
  updatePanel()
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.onclick=()=>{
  start(b.dataset.mode as Mode)
  b.blur()
})
el('quick').onclick=()=>{
 if(game){
  if(mirror)el('mirror').click()
  settings(false)
 }else start('defense')
 el('quick').blur()
}
el('playNow').onclick=()=>start(input==='camera'?'practice':'defense')
function lobby(){
 lab.reset()
 survey.end();survey.flush()
 room.close();board=undefined;el('award').hidden=true
 game=undefined;mirror=false;keys.clear();recognizer.reset()
 manualPause=trackingPause=false;pausedUntil=0
 document.body.classList.remove('inDrill')
 el('result').hidden=el('legend').hidden=el('shotNote').hidden=true
 control('pause').disabled=control('restart').disabled=true
 guide.athlete=undefined
 settings(true);updateRoster();drawer.scrollTop=0
 audio.environment(control('world').value==='4',true)
}
el('exitMatch').onclick=lobby
el('returnMenu').onclick=lobby
el('restart').onclick=el('retry').onclick=()=>{
 if(!game||board?.duel.level===-1)return
 recorder.clear()
 if(board)playSingles(board.duel.limit,board.duel.level)
 else start(game.mode,undefined,game.focus,game.lesson?coach.byKey(game.lesson.key):undefined,game.dropFeed)
}
el('pause').onclick=()=>{manualPause=!manualPause;keys.clear();recognizer.reset()}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&game){manualPause=true;audio.environment(control("world").value==="4",true);game.pause(true);keys.clear();recognizer.reset()}
})
let eventId=0
window.addEventListener('keydown',e=>{
  if(room.viewer||document.querySelector('dialog[open]'))return
  if(onlinePlayer()&&room.mode==='camera'){
    if(e.target===el('stage')&&(e.code==='Space'||e.code.startsWith('Arrow')))e.preventDefault()
    return
  }
  if(!game||input==='replay'||!el('settings').hidden||(e.target instanceof HTMLElement&&e.target.matches('input,select,textarea,summary'))||e.ctrlKey||e.metaKey)return
  if(e.target instanceof HTMLButtonElement&&e.code==='Space')return
  if(e.key.startsWith('Arrow')||e.code==='Space')e.preventDefault()
  keys.add(e.code)
  if(e.repeat||e.altKey)return
  const custom=input==='sim'&&board?.duel.level!==-1&&e.code.startsWith('Key')?coach.byKey(e.code.slice(3)):undefined
  if(custom&&(!game.focus||game.lesson?.key===custom.key)){
   command(baseOf(custom.kind),0,0,0,1,undefined,custom)
   return
  }
  if(game.lesson&&coach.byKey(game.lesson.key)===game.lesson)return
  if(e.code==='Space')command('jump',Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),0,
    Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))
  const shot=e.code==='KeyF'?(game.focus??(game.firstPerson?'serve':game.jumping?'smash':'drive')):skills[e.code]
  if(shot&&(!game.focus||game.focus===shot))command(shot,keys.has('KeyJ')?-.95:keys.has('KeyL')?.95:keys.has('ArrowLeft')?-1:keys.has('ArrowRight')?1:0)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
window.addEventListener('pagehide',()=>{room.close();camera.stop();privateVision?.stop();detector.dispose()})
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
  if(!file||onlinePlayer()||room.viewer)return
  try{
    if(file.size>40_000_000)throw Error('Tệp phát lại quá lớn')
    const check=new Heuristic();let count=0
    const frames=replay(await file.text(),frame=>{count+=check.update(frame).length})
    if(onlinePlayer()||room.viewer)return
    cameraOperation++;camera.stop();privateVision?.stop();detector.dispose();input='replay';lobby()
    el('result').hidden=true;control('pause').disabled=true;control('restart').disabled=true
    updatePanel()
    say('clipStatus',frames+' mẫu · '+count+' động tác khi phát lại')
  }catch(e){say('clipStatus',String(e))}
}
let then=performance.now()
let lastHud=0
let lastScene=0
let lastSwish=''
let sounded:Drill['lastContact']
let previousPhase=''
let fps=60
function reportSkill(g:Drill){
  const samples=g.trials,lesson=g.lesson
  el('refineSkill').hidden=el('skillReport').hidden=!lesson
  if(!lesson){say('skillReport','');return}
  const mean=(field:keyof typeof samples[number])=>
    (samples.reduce((n,v)=>n+v[field],0)/samples.length).toFixed(2).replace('.',',')
  say('skillReport',samples.length?
    'Trung bình '+samples.length+' cú vào sân · Đỉnh '+mean('peak')+' m · Bay '+mean('duration')+' s · Sâu '+mean('depth')+' m từ lưới':
    'Chưa có cú vào sân. Thử đổi độ bổng hoặc đợi tín hiệu nhấn '+lesson.key+'.')
}
el('refineSkill').onclick=()=>{if(game?.lesson)lab.refine(game.lesson)}
function animate(now:number){
  const dt=Math.min(.25,(now-then)/1000)
  then=now
  if(dt>0)fps=fps*.96+(1/dt)*.04
  if(game){
    if(game.lesson&&(input!=='sim'||coach.byKey(game.lesson.key)!==game.lesson)){
      game.lesson=undefined
      game.trials.length=0
      reportSkill(game)
      say('resultHeading',(game.focus?labels[game.focus]:'Bài tập')+' · Kết quả 6 lượt')
    }
    if(input==='camera'){
      if(now-lastUsable>440||needsSetup()||!video.srcObject)trackingPause=true
      if(!needsSetup()&&trackingPause&&trackingStarted&&now-lastUsable<200&&now-goodSince>340){
        trackingPause=false
        pausedUntil=now+650
      }
      game.target=moveTarget
    }else if(input==='sim' && !game.paused&&!game.jumping){
      const x=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0)
      const z=(keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0)
      game.target={x:clamp(game.target.x+x*dt*4,-2.58,2.58),z:clamp(game.target.z+z*dt*3,1.1,6.1)}
    }
    const ownPause=!room.viewer&&(mirror||manualPause||trackingPause||now<pausedUntil||document.hidden)
    if(room.active)room.sync(now,ownPause)
    if(!game){requestAnimationFrame(animate);return}
    const paused=ownPause||room.peerPaused
    if(pendingServe&&(paused||game!==pendingServe||!serviceReady(game)||input!=='camera'))pendingServe=undefined
    if(arena)arena.serviceDrive=pendingServe?clamp((now-serveStart)/115,0,1):0
    if(pendingServe&&now-serveStart>=115){
     pendingServe=undefined
     command('serve',faceReadout.aim(now,0),0,0,1,serveCapture)
    }
    if(paused){recovery.cancel();coach.interrupt()}
    if(game.paused!==paused){game.pause(paused);keys.clear();audio.environment(control('world').value==='4',paused)}
    const amount=Number(control('smashFx').value)
    if(arena)arena.smashIntensity=amount
    const cue=impactCue(game,amount,reduced.checked)
    const elapsed=dt-Math.min(dt,.05)*(1-cue.rate)
    if(!paused&&game.phase!=='results'&&(!board||board.duel.winner<0))survey.tick(Math.max(0,dt),room.viewer)
    if(board){if(board.side===0&&!room.viewer)board.duel.tick(elapsed)}
    else game.tick(elapsed)
    survey.progress(board?.duel.best??game.returns,room.latency,board?board.duel.winner>=0:game.phase==='results')
    if(game.swing&&lastSwish!==game.swing.id&&game.time>=game.swing.at-.11&&!game.paused){
      lastSwish=game.swing.id
      audio.swish(game.player.x)
    }
    const message=game.feedback
    const hit=game.lastContact
    if(hit&&hit!==sounded){
      el('stage').dataset.contact=hit.shot
      el('stage').dataset.custom=game.swing?.custom?.key??''
      el('stage').dataset.form=game.swing?.touch!==undefined?'block':hit.shot
      sounded=hit
      if(input==='camera'&&game.mode!=='serve'&&now-lastUsable<200)recovery.start(lastUsable,moveTarget.x/1.57)
      audio.play(true,hit.point.x,hit.shot==='smash'?amount:0)
    }
    if(previousPhase!==game.phase&&game.phase==='feed')audio.play(false)
    previousPhase=game.phase
    if(now-lastHud>80){
      const progress=el<HTMLProgressElement>('roundProgress')
      progress.max=game.settings.limit
      progress.value=game.attempts
      progress.hidden=game.mode!=='defense'&&!game.focus
      lab.hud(now,!paused&&game.phase!=='results'&&board?.duel.level!==-1&&input!=='replay',game.focus,game.lesson)
      if(input==='camera'){
        for(const [key,x] of [['laneBody',moveTarget.x],['lanePlayer',game.player.x],['laneBall',game.cue.x]] as const)
          el(key).style.left=clamp(50+x/5.18*100,0,100)+'%'
        for(const [key,z] of [['laneBody',moveTarget.z],['lanePlayer',game.player.z],['laneBall',game.cue.z]] as const)
          el(key).style.top=game.settings.depth?clamp((z-1)/5.3*100,10,90)+'%':''
        el('laneBall').hidden=!['ready','feed'].includes(game.phase)
        el('laneBody').hidden=trackingPause
        el('airCue').hidden=!game.jumping||game.paused
        el('cameraPanel').dataset.air=String(game.jumping)
      }
      say('run','Chuỗi '+game.streak)
      el('coach').hidden=input!=='camera'||game.paused||(!recovery.waiting&&!recovery.latest)
      if(!el('coach').hidden)say('coach',recovery.waiting?'Thu chân về giữa':'Về giữa · '+recovery.latest+' ms')
      say('phase',(game.focus?'Bài tập':modes[game.mode])+' · '+(game.firstPerson?'Góc nhìn thứ nhất':phases[game.phase]))
      el('legend').hidden=!control('forecast').checked||game.phase!=='feed'||game.paused
      say('score',game.mode==='practice'?'Tập tự do':game.returns+' hợp lệ · '+game.attempts+(game.mode==='defense'||game.focus?' / '+game.settings.limit:'')+' lượt')
      const ready=game.phase==='feed'&&!game.paused&&game.readyToHit(input==='camera'?cameraLag+.04:0)
      say('feedback',needsSetup()?'Mở Thiết lập → Căn chỉnh để hoàn tất 6 bước':trackingPause?'Tạm dừng · Tìm lại vị trí':now<pausedUntil?'Chuẩn bị tiếp tục':manualPause?'Đang tạm dừng':feedback[message]??(message||(
        game.phase==='countdown'?String(Math.max(1,Math.ceil(3-game.time))):
        game.phase==='ready'?(game.firstPerson?'Đưa tay giữ cầu, thả rồi đánh thấp':game.cameraControl&&game.settings.depth?((game.cue.z<3.4?'Tiến':game.cue.z>3.9?'Lùi':'Giữa sân')+(game.cue.x<-.2?' · trái':game.cue.x>.2?' · phải':'')):game.cue.x<-.2?'Chuẩn bị bên trái':game.cue.x>.2?'Chuẩn bị bên phải':'Chuẩn bị giữa sân'):
        game.phase==='feed'?(ready?(input==='sim'?(game.jumping?'F · Đập ngay':'F · Đánh ngay'):'Vung vợt ngay'):game.swing&&game.time<game.swing.at?(game.canRevise?'Đón cầu · '+(game.swing.custom?.name??(game.swing.touch!==undefined?'Hãm sát lưới':labels[game.swing.shot])):'Đang đón cầu'):'Đón cầu'):'Về giữa sân')))
      el('feedback').dataset.ready=String(ready)
      if(game.focus&&!paused&&(game.firstPerson&&game.phase==='ready'||ready)){
        const action=game.lowDrop?'Hãm sát lưới':game.focus==='drop'?'Bỏ nhỏ cao':labels[game.focus]
        if(input==='sim')say('feedback',game.lesson?game.lesson.key+' · '+game.lesson.name+' ngay':hotkey[game.focus]+' · '+action+' ngay')
        else if(input==='camera'&&game.focus==='drop')say('feedback',action+' · Vung ngay')
      }
      if(!paused&&hit&&game.phase==='return'&&game.time-hit.at<1.1){
        if(game.swing?.custom)say('feedback',game.swing.custom.key+' · '+game.swing.custom.name)
        else if(game.swing?.touch!==undefined)say('feedback','Hãm cầu · Sát lưới')
        else if(hit.shot==='lift')say('feedback','Nâng cao · Cuối sân')
        else if(hit.shot==='clear'&&game.swing?.skill!=='punch')say('feedback','Phông cao · Cuối sân')
      }
      const showSmash=hit?.shot==='smash'&&game.time-hit.at<.65&&amount>0&&!game.paused
      const block=game.swing?.id==='reflex'&&hit&&game.time-hit.at<.58&&!game.paused
      el('shotNote').hidden=!showSmash&&!block
      if(block)say('shotNote','ĐỠ PHẢN XẠ')
      if(showSmash)say('shotNote',hit.airborne?'BẬT NHẢY · ĐẬP CẦU':'ĐẬP CẦU')
      say('pause',manualPause?'Tiếp tục':'Tạm dừng')
      if(game.phase==='results'&&el('result').hidden){
        el('result').hidden=false
        reportSkill(game)
        const rate=Math.round(game.returns/Math.max(1,game.attempts)*100)
        const average=game.response.length?Math.round(game.response.reduce((a,b)=>a+b,0)/game.response.length*1000)+' ms':'—'
        const detail=game.focus?'':' · Vùng '+game.lanes.size+'/3 · '+average
        say('summary',game.returns+'/'+game.attempts+' hợp lệ · '+rate+'% · Chuỗi '+game.best+detail)
        el('coachSummary').hidden=!recovery.count
        say('coachSummary','Về giữa sau cú đánh lệch biên · Trung bình '+recovery.mean+' ms ('+recovery.count+' lần)')
        say('misses',Object.entries(game.misses).map(([reason,n])=>(feedback[reason]??reason)+' ×'+n).join(' · '))
      }
      if(board){
        board.update(room.peerPaused)
        say('help',input==='camera'?(onlinePlayer()?'Phòng Camera · Vung tay để đánh · Nhún rồi bật để nhảy':'Nghiêng vợt để chọn hướng · Vung tay để đánh · F hỗ trợ'):keyGuide())
        if(room.viewer)say('help','Khán đài · Cổ vũ bằng biểu cảm hoặc bình luận')
      }
      if(input==='camera'&&serviceReady(game)&&!room.viewer&&!game.paused){
       say('feedback',({raise:'Giơ cả hai tay · Tay trống giữ cầu trước ngực',hold:'Giữ yên một nhịp',
        strike:'Thả cầu · Đưa vợt về phía tay giữ cầu',sent:'Giao cầu'})[recognizer.servicePhase])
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
    if(input==='camera'&&control('floorSetup').checked)syncSetup()
    if(recorder.clip)say('clipStatus',recorder.clip.frames.length+' mẫu · '+recorder.clip.predictions.length+' dự đoán'+(recorder.active?' · Đang ghi':''))
    lastHud=now
  }
  if(input==='camera'&&!el('cameraPanel').hidden&&!el<HTMLDialogElement>('lab').open){
    if(now-lastPose>440&&guide.frame){
      guide.frame=undefined
      el('rimCue').hidden=true;faceReadout.reset()
      cameraStatus('Mất tín hiệu · Kiểm tra camera')
    }
    guide.draw()
  }
  const live=input==='camera'&&control('poseMode').value==='live'?tracker.read(now):undefined
  if(mirror)say('mirrorState',!live?'Chờ nhận diện':live.weight<.6?'Đang bắt dáng':'Đang bám cơ thể')
  // Keep the room list responsive when several clients share the GPU.
  if(!el<HTMLDialogElement>('lab').open&&(game||!el<HTMLDialogElement>('club').open||now-lastScene>250)){
    if(arena)arena.coach=board?.duel.level===-1||input==='replay'?undefined:coach
    // Hosted CI exercises controls, inference, physics and transport without drawing every 3D frame.
    if(import.meta.env.VITE_CI_SIM_ONLY!=='1')arena?.render(game,reduced.checked,room.viewer?undefined:live,mirror&&!room.viewer)
    lastScene=now
  }
  requestAnimationFrame(animate)
}
control('world').dispatchEvent(new Event('change'))
updatePanel()
requestAnimationFrame(animate)


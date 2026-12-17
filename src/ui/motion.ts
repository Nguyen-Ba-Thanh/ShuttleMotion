import type {Movement} from '../motion/gait'
import {fit} from '../motion/fit'
import {install,override} from '../motion/library'
import type {Shot} from '../sim/drill'
import type {Arena} from '../render/arena'
import {roster} from '../sim/profiles'

export function motionPanel(arena:Arena|undefined,selected:()=>number,inDrill:()=>boolean){
 const get=(id:string)=>document.getElementById(id)!
 const file=get('motionFile') as HTMLInputElement
 const video=get('motionVideo') as HTMLVideoElement
 const technique=get('motionShot') as HTMLSelectElement
 const sourceHand=get('motionLeft') as HTMLInputElement
 const clock=get('motionTime') as HTMLInputElement
 const learn=get('learnMotion') as HTMLButtonElement
 const play=get('previewMotion') as HTMLButtonElement
 const step=get('previewStep') as HTMLButtonElement
 step.onclick=()=>arena?.previewMovement((get('stepChoice') as HTMLSelectElement).value as Movement)
 const remove=get('resetMotion') as HTMLButtonElement
 const status=get('motionStatus')
 let url=''
 let busy=false
 const shot=()=>technique.value as Shot
 function refresh(){
  const custom=override(selected(),shot())
  status.textContent=roster[selected()].name+' · '+(custom?'Đã lưu chuyển động từ video':shot()==='serve'?'Giao cầu dựng tay':'Mẫu phối từ video')
  remove.disabled=!custom||busy
  step.disabled=play.disabled=busy||inDrill()
  learn.disabled=busy||!url||!Number.isFinite(video.duration)
 }
 video.onloadeddata=()=>{
  const t=video.duration/2
  video.currentTime=t
  clock.value=t.toFixed(3)
  clock.max=video.duration.toString()
  refresh()
 }
 video.ontimeupdate=()=>{if(!busy&&document.activeElement!==clock)clock.value=video.currentTime.toFixed(3)}
 clock.onchange=()=>{if(url){video.pause();video.currentTime=Number(clock.value)}}
 file.onchange=()=>{
  const clip=file.files?.[0]
  if(!clip)return
  if(url)URL.revokeObjectURL(url)
  video.hidden=false
  video.src=url=URL.createObjectURL(clip)
  learn.disabled=true
  status.textContent='Đang mở video…'
  video.onerror=()=>{status.textContent='Không đọc được clip. Thử MP4 H.264 hoặc WebM.'}
 }
 technique.onchange=refresh
 play.onclick=()=>arena?.previewShot(shot())
 remove.onclick=()=>{install(selected(),shot(),null);refresh()}
 learn.onclick=async()=>{
  const player=selected(),stroke=shot(),contact=Number(clock.value)
  busy=true
  video.pause()
  video.controls=false
  file.disabled=technique.disabled=clock.disabled=sourceHand.disabled=true
  refresh()
  let message=''
  try{
   const {extract}=await import('../motion/extract')
   const frames=await extract(video,contact,sourceHand.checked,n=>{status.textContent='Đang đọc chuyển động · '+n+'/25'})
   install(player,stroke,fit(frames))
   message=roster[player].name+' · Đã lưu từ '+frames.length+' mẫu khớp'
   if(player===selected()&&!inDrill())arena?.previewShot(stroke)
  }catch(e){message=e instanceof Error?e.message:'Không thể phân tích clip.'}
  finally{
   video.controls=true
   busy=file.disabled=technique.disabled=clock.disabled=sourceHand.disabled=false
   refresh()
   status.textContent=message
  }
 }
 refresh()
 return refresh
}

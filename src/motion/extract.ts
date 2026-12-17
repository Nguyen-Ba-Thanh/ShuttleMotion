import {FilesetResolver,PoseLandmarker} from '@mediapipe/tasks-vision'
import {features,type Observation} from './fit'

export function seek(video:HTMLVideoElement,seconds:number){
 return new Promise<void>((resolve,reject)=>{
  if(video.readyState>=2&&Math.abs(video.currentTime-seconds)<.0001){resolve();return}
  const timeout=setTimeout(()=>done(false),5000)
  function done(ok:boolean){
   clearTimeout(timeout)
   video.onseeked=null;video.onerror=null
   if(ok)resolve()
   else reject(Error('Không giải mã được video. Thử MP4 H.264 hoặc WebM.'))
  }
  video.onseeked=()=>done(true)
  video.onerror=()=>done(false)
  video.currentTime=seconds
 })
}
export async function extract(video:HTMLVideoElement,contact:number,left=false,progress=(n:number)=>{void n},measure:typeof features=features){
 if(!Number.isFinite(video.duration)||contact<.11||contact>video.duration-.11)throw Error('Chọn điểm chạm cách hai đầu clip ít nhất 0,11 giây.')
 const base=new URL(import.meta.env.BASE_URL,location.href)
 const files=await FilesetResolver.forVisionTasks(new URL('vision',base).href)
 const detector=await PoseLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:new URL('models/pose.task',base).href,delegate:'CPU'},
  runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.42,minTrackingConfidence:.45
 })
 const observations:Observation[]=[]
 const canvas=document.createElement('canvas')
 const factor=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight))
 canvas.width=video.videoWidth*factor;canvas.height=video.videoHeight*factor
 const ctx=canvas.getContext('2d')!
 try{
  video.pause()
  for(let i=-12;i<=12;i++){
   const seconds=contact+i/24
   if(seconds<0||seconds>=video.duration)continue
   await seek(video,seconds)
   ctx.drawImage(video,0,0,canvas.width,canvas.height)
   const result=detector.detectForVideo(canvas,(i+13)*42)
   const pose=measure(result.worldLandmarks[0]??[],i/24,left)
   if(pose)observations.push(pose)
   progress(i+13)
  }
 }finally{detector.close()}
 await seek(video,contact)
 return observations
}

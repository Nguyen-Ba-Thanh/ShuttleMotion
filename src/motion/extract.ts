import {FilesetResolver,PoseLandmarker} from '@mediapipe/tasks-vision'
import {features,type Observation} from './fit'
import {region,type FocusRegion} from '../coach/crop'
import type {PoseFrame} from '../vision/types'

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
 const observations:Observation[]=[]
 await scanPose(video,contact,left,(frame,t)=>{
  const pose=measure([...(frame.worldLandmarks??[])],t,left)
  if(pose)observations.push(pose)
  progress(Math.round(t*24)+13)
 })
 return observations
}
export async function scanPose(video:HTMLVideoElement,contact:number,left:boolean,consume:(frame:PoseFrame,t:number)=>void,signal?:AbortSignal,crop?:FocusRegion|[number,number,number,number]){
 if(!Number.isFinite(contact)||!Number.isFinite(video.duration)||contact<.11||contact>video.duration-.11)throw Error('Chọn điểm chạm cách hai đầu clip ít nhất 0,11 giây.')
 const base=new URL(import.meta.env.BASE_URL,location.href)
 const files=await FilesetResolver.forVisionTasks(new URL('vision',base).href)
 const detector=await PoseLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:new URL('models/pose.task',base).href,delegate:'CPU'},
  runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.42,minTrackingConfidence:.45
 })
 const canvas=document.createElement('canvas')
 const box=Array.isArray(crop)?crop:region(video.videoWidth,video.videoHeight,crop?.zoom??1,crop?.x??.5,crop?.y??.5)
 const factor=Array.isArray(crop)?512/box[2]:Math.min(1,960/Math.max(box[2],box[3]))
 canvas.width=box[2]*factor;canvas.height=box[3]*factor
 const ctx=canvas.getContext('2d')!
 try{
  video.pause()
  for(let i=-12;i<=12;i++){
   signal?.throwIfAborted()
   const seconds=contact+i/24
   if(seconds<0||seconds>=video.duration)continue
   await seek(video,seconds)
   ctx.drawImage(video,...box,0,0,canvas.width,canvas.height)
   const result=detector.detectForVideo(canvas,(i+13)*42)
   consume({captureMs:seconds*1000,seq:i+13,width:canvas.width,height:canvas.height,handedness:left?'left':'right',
    landmarks:result.landmarks[0]??[],worldLandmarks:result.worldLandmarks[0]},i/24)
  }
 }finally{detector.close()}
 signal?.throwIfAborted()
 await seek(video,contact)
}

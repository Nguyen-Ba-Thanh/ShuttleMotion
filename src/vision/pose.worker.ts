import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import {imageRacket} from './outline'
import {projectBox} from './wrist'
let landmarker:PoseLandmarker|undefined
let previous:{t:number;angle:number;right:boolean}|undefined
self.onmessage=async ({data})=>{
  if(data.base){
    try{
      const files=await FilesetResolver.forVisionTasks(new URL('vision',data.base).href,true)
      landmarker=await PoseLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('models/pose.task',data.base).href,delegate:'CPU'},
        runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minTrackingConfidence:.55,
      })
      self.postMessage({ready:true})
    }catch(error){self.postMessage({error:String(error)})}
    return
  }
  const bitmap:ImageBitmap=data.bitmap
  try{
    const result=landmarker?.detectForVideo(bitmap,data.captureMs)
    const landmarks=result?.landmarks[0]??[]
    let racket
    if(import.meta.env.MODE==='demo'&&data.outline&&landmarks.length){
      try{
        const found=imageRacket(bitmap,landmarks,data.right)
        if(found?.box.points){
          const {tip,butt}=found.box.points
          const angle=Math.atan2(tip.y-butt.y,tip.x-butt.x)
          // A single ellipse on a busy wall is insufficient evidence to steer a shot.
          if(previous&&data.right===previous.right&&data.captureMs-previous.t<175&&
             Math.cos(angle-previous.angle)>.82)racket=projectBox(found.box,found.view)
          previous={t:data.captureMs,angle,right:data.right}
        }
      }catch{/* Keep pose playable on devices without an offscreen 2D context. */}
    }
    self.postMessage({seq:data.seq,captureMs:data.captureMs,width:bitmap.width,height:bitmap.height,landmarks,racket,worldLandmarks:result?.worldLandmarks[0]??[]})
  }catch(error){self.postMessage({error:String(error)})}
  finally{bitmap.close()}
}

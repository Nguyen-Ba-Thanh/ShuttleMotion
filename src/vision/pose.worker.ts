import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
let landmarker:PoseLandmarker|undefined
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
    self.postMessage({seq:data.seq,captureMs:data.captureMs,width:bitmap.width,height:bitmap.height,landmarks:result?.landmarks[0]??[],worldLandmarks:result?.worldLandmarks[0]??[]})
  }catch(error){self.postMessage({error:String(error)})}
  finally{bitmap.close()}
}

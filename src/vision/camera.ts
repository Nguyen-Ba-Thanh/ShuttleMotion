import type { Hand, PoseFrame } from './types'

export class Camera {
  private worker?:Worker
  private stream?:MediaStream
  private frameId=0
  private generation=0
  private busy=false
  private seq=0
  private last=0
  hand:Hand='right'
  outline=true
  constructor(readonly video:HTMLVideoElement,private pose:(frame:PoseFrame)=>void,private status:(text:string)=>void,
              private capture?:(time:number)=>void) {}
  async start(deviceId?:string) {
    this.stop()
    const generation=this.generation
    try {
      if(!navigator.mediaDevices?.getUserMedia) throw Error('Camera cần HTTPS hoặc localhost')
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},deviceId:deviceId?{exact:deviceId}:undefined},audio:false})
      if(this.generation!==generation){stream.getTracks().forEach(track=>track.stop());return false}
      this.stream=stream
      stream.getVideoTracks()[0].addEventListener('ended',()=>{
        if(generation===this.generation){this.stop();this.status('Camera đã ngắt')}
      },{once:true})
      this.video.srcObject=stream
      await this.video.play()
      if(generation!==this.generation)return false
      const worker=new Worker(new URL('./pose.worker.ts',import.meta.url),{type:'module'})
      this.worker=worker
      worker.onerror=()=>this.status('Không thể chạy bộ theo dõi tư thế')
      worker.onmessage=({data})=>{
        if(generation!==this.generation)return
        if(data.error){
          console.warn('Pose Landmarker:',data.error)
          this.busy=false
          this.status('Lỗi mô hình tư thế. Kiểm tra tệp mô hình cục bộ.')
          return
        }
        if(data.ready){this.status('Đứng giữa khung');this.schedule(generation);return}
        this.busy=false
        if(data.seq<=this.last || performance.now()-data.captureMs>350)return
        this.last=data.seq
        this.pose({...data,handedness:this.hand})
      }
      worker.postMessage({base:new URL(import.meta.env.BASE_URL,location.href).href})
      this.status('Đang tải mô hình tư thế…')
      return true
    }catch(error){
      if(generation!==this.generation)return false
      this.stop()
      const name=error instanceof DOMException?error.name:''
      this.status(name==='NotAllowedError'?'Quyền camera bị từ chối':name==='NotFoundError'?'Không tìm thấy camera':String(error))
      return false
    }
  }
  private schedule(generation:number) {
    this.frameId=this.video.requestVideoFrameCallback(async (now)=>{
      if(generation!==this.generation)return
      this.schedule(generation)
      if(this.busy||!this.worker)return
      this.busy=true
      try{
        this.capture?.(now)
        const bitmap=await createImageBitmap(this.video)
        if(generation!==this.generation || !this.worker){bitmap.close();return}
        this.worker.postMessage({bitmap,seq:++this.seq,captureMs:now,right:this.hand==='right',outline:this.outline},[bitmap])
      }catch{
        if(generation===this.generation)this.busy=false
      }
    })
  }
  stop() {
    this.generation++
    this.video.cancelVideoFrameCallback(this.frameId)
    this.worker?.terminate()
    this.worker=undefined
    this.stream?.getTracks().forEach(track=>track.stop())
    this.stream=undefined
    this.video.srcObject=null
    this.busy=false
  }
}

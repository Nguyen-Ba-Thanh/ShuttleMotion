import type { PoseFrame, RacketObservation } from './types'
export type RacketManifest={schema:1;className:'badminton_racket';size:number;confidence:number;iou:number;sha256:string;layout:'1x5xN'}
export function manifest(text:string):RacketManifest{
  const m=JSON.parse(text)
  if(m.schema!==1||m.className!=='badminton_racket'||m.layout!=='1x5xN'||
     ![320,416,640].includes(m.size)||!(m.confidence>=.1&&m.confidence<=.95)||
     !(m.iou>.05&&m.iou<.95)||!/^[a-f0-9]{64}$/i.test(m.sha256))throw Error('Thông số mô hình vợt không hợp lệ')
  return m
}
export function decode(data:Float32Array,n:number,s:number,width:number,height:number,conf:number,iou:number) {
  const ratio=Math.min(s/width,s/height)
  const w=width*ratio,h=height*ratio,px=(s-w)/2,py=(s-h)/2
  const boxes:RacketObservation[]=[]
  const clip=(a:number)=>Math.max(0,Math.min(1,a))
  for(let i=0;i<n;i++){
    const [cx,cy,bw,bh,score]=[data[i],data[n+i],data[2*n+i],data[3*n+i],data[4*n+i]]
    if(![cx,cy,bw,bh,score].every(Number.isFinite)||score<conf||score>1||bw<=0||bh<=0)continue
    const x=clip((cx-bw/2-px)/w),y=clip((cy-bh/2-py)/h)
    const right=clip((cx+bw/2-px)/w),bottom=clip((cy+bh/2-py)/h)
    if(right>x&&bottom>y)boxes.push({x,y,w:right-x,h:bottom-y,confidence:score})
  }
  const kept:RacketObservation[]=[]
  for(const box of boxes.sort((a,b)=>b.confidence-a.confidence).slice(0,120)){
    if(kept.some(other=>{
      const area=Math.max(0,Math.min(box.x+box.w,other.x+other.w)-Math.max(box.x,other.x))*
        Math.max(0,Math.min(box.y+box.h,other.y+other.h)-Math.max(box.y,other.y))
      return area/(box.w*box.h+other.w*other.h-area)>iou
    }))continue
    kept.push(box)
  }
  return kept
}
export class RacketDetector {
  private worker?:Worker
  private ready=false
  private busy=false
  private latest?:{at:number;boxes:RacketObservation[]}
  private sent=-Infinity
  private associated?:RacketObservation
  constructor(private status:(text:string)=>void) {}
  async load(model:File,metadata:File){
    const m=manifest(await metadata.text())
    const bytes=await model.arrayBuffer()
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
    if(digest!==m.sha256.toLowerCase())throw Error('SHA-256 mô hình vợt không khớp')
    this.dispose()
    const worker=new Worker(new URL('./racket.worker.ts',import.meta.url),{type:'module'})
    this.worker=worker
    this.status('Đang tải mô hình vợt…')
    worker.onmessage=({data})=>{
      if(this.worker!==worker)return
      this.busy=false
      if(data.error){this.ready=false;this.status('Lỗi mô hình vợt: '+data.error)}
      if(data.ready){this.ready=true;this.status('Mô hình vợt đã tải')}
      if(data.boxes)this.latest=data
    }
    worker.onerror=()=>{if(this.worker===worker){this.ready=false;this.busy=false;this.status('Không thể chạy mô hình vợt')}}
    worker.postMessage({bytes,m,base:new URL(import.meta.env.BASE_URL,location.href).href},[bytes])
  }
  async sample(video:HTMLVideoElement,at:number){
    if(!this.ready||this.busy||at-this.sent<115)return
    this.busy=true;this.sent=at
    const worker=this.worker
    try {
      const image=await createImageBitmap(video)
      if(worker!==this.worker){image.close();return}
      worker?.postMessage({image,at},[image])
    }catch{if(worker===this.worker)this.busy=false}
  }
  observation(f:PoseFrame) {
    const wrist=f.landmarks[f.handedness==='right'?16:15]
    const latest=this.latest
    if(!wrist||wrist.visibility<.55||!latest||f.captureMs<latest.at||f.captureMs-latest.at>225){
      this.associated=undefined;return
    }
    const gap=(b:RacketObservation)=>Math.hypot(Math.max(b.x-wrist.x,0,wrist.x-b.x-b.w),Math.max(b.y-wrist.y,0,wrist.y-b.y-b.h))
    const old=this.associated
    const rank=(b:RacketObservation)=>b.confidence-2*gap(b)-(old?.w?Math.hypot(b.x-old.x,b.y-old.y)*.4:0)
    this.associated=latest.boxes.filter(b=>gap(b)<.16).sort((a,b)=>rank(b)-rank(a))[0]
    return this.associated
  }
  dispose(){
    this.worker?.terminate()
    this.worker=undefined;this.latest=undefined;this.associated=undefined;this.ready=false;this.busy=false;this.sent=-Infinity
  }
}

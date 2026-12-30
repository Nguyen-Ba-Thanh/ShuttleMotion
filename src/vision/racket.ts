import type { PoseFrame, RacketObservation } from './types'
import {wristView} from './wrist'
export type RacketManifest={view?:'wrist';className:'badminton_racket';size:number;confidence:number;iou:number;sha256:string}&(
  {schema:1;layout:'1x5xN'}|{schema:2;layout:'1x14xN';keypoints:['butt','throat','tip']}|
  {schema:3;layout:'1x20xN';keypoints:['butt','throat','tip','rimA','rimB']}
)
export function manifest(text:string):RacketManifest{
  const m=JSON.parse(text)
  const boxes=m?.schema===1&&m.layout==='1x5xN'
  const pose=m?.schema===3&&m.layout==='1x20xN'&&JSON.stringify(m.keypoints)==='["butt","throat","tip","rimA","rimB"]'||
    m?.schema===2&&m.layout==='1x14xN'&&JSON.stringify(m.keypoints)==='["butt","throat","tip"]'
  if(!(boxes||pose)||m.className!=='badminton_racket'||![m.confidence,m.iou].every(Number.isFinite)||
     !(m.view===undefined?[320,416,640].includes(m.size):pose&&m.view==='wrist'&&m.size===160)||!(m.confidence>=.1&&m.confidence<=.95)||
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
    if(right<=x||bottom<=y)continue
    const box={x,y,w:right-x,h:bottom-y,confidence:score}
    if(data.length===14*n||data.length===20*n){
      const point=(j:number)=>({x:(data[j*n+i]-px)/w,y:(data[(j+1)*n+i]-py)/h,confidence:data[(j+2)*n+i]})
      const butt=point(5),throat=point(8),tip=point(11)
      const dx=(tip.x-butt.x)*w,dy=(tip.y-butt.y)*h,length=Math.hypot(dx,dy)
      const u=(throat.x-butt.x)*w,v=(throat.y-butt.y)*h
      const along=(u*dx+v*dy)/(length*length)
      const valid=[butt,throat,tip].every(p=>p.confidence>=.55&&p.confidence<=1&&
        p.x>=Math.max(0,x-.03)&&p.x<=Math.min(1,right+.03)&&p.y>=Math.max(0,y-.03)&&p.y<=Math.min(1,bottom+.03))
      if(valid&&length>s*.045&&along>.25&&along<.9&&Math.abs(u*dy-v*dx)<.14*length*length){
        if(data.length===20*n){
          const rimA=point(14),rimB=point(17)
          const span=Math.hypot((rimA.x-rimB.x)*w,(rimA.y-rimB.y)*h)/length
          const reliable=[rimA,rimB].every((p,k)=>{
            const a=(p.x-butt.x)*w,b=(p.y-butt.y)*h
            const d=(a*dx+b*dy)/(length*length)
            return p.confidence>=.55&&p.confidence<=1&&d>.41&&d<1.12&&
              (dx*b-dy*a)*(k?1:-1)>0&&p.x>=Math.max(0,x-.03)&&p.x<=Math.min(1,right+.03)&&
              p.y>=Math.max(0,y-.03)&&p.y<=Math.min(1,bottom+.03)
          })
          if(reliable&&span>.025&&span<.64){
            boxes.push({...box,points:{butt,throat,tip,rimA,rimB}})
            continue
          }
        }
        boxes.push({...box,points:{butt,throat,tip}})
        continue
      }
    }
    boxes.push(box)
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
  private generation=0
  private wrist=false
  five=false
  async builtIn(){
    if(this.worker)return
    const id=++this.generation
    const base=new URL('models/racket/',new URL(import.meta.env.BASE_URL,location.href))
    this.status('Đang mở vợt 5 điểm…')
    try{
      const meta=await fetch(new URL('racket.json',base),{cache:'no-cache'})
      if(!meta.ok)throw Error()
      const text=await meta.text()
      const m=manifest(text)
      if(m.schema!==3)throw Error()
      const model=await fetch(new URL('racket.onnx?v='+m.sha256,base))
      if(!model.ok)throw Error()
      const bytes=await model.arrayBuffer()
      if(id!==this.generation)return
      await this.load(new File([bytes],'racket.onnx'),new File([text],'racket.json'))
    }catch{
      if(id===this.generation)this.status('Không tải được vợt 5 điểm · Vẫn chơi bằng tay')
    }
  }
  get wristModel(){return this.wrist}
  private ready=false
  private busy=false
  private latest?:{at:number;boxes:RacketObservation[]}
  private sent=-Infinity
  private associated?:RacketObservation
  constructor(private status:(text:string)=>void,private report?:(text:string)=>void) {}
  async load(model:File,metadata:File){
    const id=++this.generation
    const m=manifest(await metadata.text())
    const bytes=await model.arrayBuffer()
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
    if(id!==this.generation)return
    if(digest!==m.sha256.toLowerCase()){
      this.status('SHA-256 mô hình vợt không khớp')
      throw Error('SHA-256 mô hình vợt không khớp')
    }
    this.dispose()
    const worker=new Worker(new URL('./racket.worker.ts',import.meta.url),{type:'module'})
    this.worker=worker
    this.five=m.schema===3
    this.wrist=m.view==='wrist'
    this.status('Đang tải mô hình vợt…')
    worker.onmessage=({data})=>{
      if(this.worker!==worker)return
      this.busy=false
      if(data.error){this.ready=false;this.status('Lỗi mô hình vợt: '+data.error)}
      if(data.ready){this.ready=true;this.status('Mô hình vợt đã tải')}
      if(data.boxes){
        this.latest=data
        const count=data.boxes.length
        this.report?.((m.schema===3?'5 điểm':this.wrist?'Thử nghiệm · Cổ tay':m.schema===2?'3 điểm':'Khung vợt')+' · '+count+' phát hiện · '+Math.round(performance.now()-data.at)+' ms')
      }
    }
    worker.onerror=()=>{if(this.worker===worker){this.ready=false;this.busy=false;this.status('Không thể chạy mô hình vợt')}}
    worker.postMessage({bytes,m,base:new URL(import.meta.env.BASE_URL,location.href).href},[bytes])
  }
  async sample(video:HTMLVideoElement,at:number,frame?:PoseFrame){
    if(!this.ready||this.busy||at-this.sent<(this.wrist?62:115))return
    const view=this.wrist&&frame&&at>=frame.captureMs&&at-frame.captureMs<=225?wristView(frame):undefined
    if(this.wrist&&!view){
      this.latest=undefined
      this.report?.('Đưa cổ tay, vai và hông vào khung')
      return
    }
    this.busy=true;this.sent=at
    const worker=this.worker
    try {
      const image=await createImageBitmap(video)
      if(worker!==this.worker){image.close();return}
      worker?.postMessage({image,at,view},[image])
    }catch{if(worker===this.worker)this.busy=false}
  }
  observation(f:PoseFrame) {
    const wrist=f.landmarks[f.handedness==='right'?16:15]
    const latest=this.latest
    if(!wrist||wrist.visibility<.55||!latest||f.captureMs<latest.at||f.captureMs-latest.at>225){
      this.associated=undefined;return
    }
    const gap=(b:RacketObservation)=>b.points?
      Math.hypot((b.points.butt.x-wrist.x)*f.width/f.height,b.points.butt.y-wrist.y):
      Math.hypot(Math.max(b.x-wrist.x,0,wrist.x-b.x-b.w),Math.max(b.y-wrist.y,0,wrist.y-b.y-b.h))
    const old=this.associated
    const rank=(b:RacketObservation)=>b.confidence-2*gap(b)-(old?.w?Math.hypot(b.x-old.x,b.y-old.y)*.4:0)
    this.associated=latest.boxes.filter(b=>gap(b)<.16).sort((a,b)=>rank(b)-rank(a))[0]
    // Retain box evidence briefly, but never steer a fast swing with an old shaft.
    if(this.associated?.points&&f.captureMs-latest.at>130)return {...this.associated,points:undefined}
    return this.associated?{...this.associated,observedAt:latest.at}:undefined
  }
  dispose(){
    this.generation++
    this.five=false
    this.worker?.terminate()
    this.worker=undefined;this.latest=undefined;this.associated=undefined;this.ready=false;this.busy=false;this.sent=-Infinity
  }
}

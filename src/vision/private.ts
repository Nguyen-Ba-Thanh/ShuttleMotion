import {decode} from './racket'
import {projectBox,wristView} from './wrist'
import type {PoseFrame,RacketObservation} from './types'

// Self-hosted edition only. A new camera session always requires fresh consent.
export class PrivateRacket{
 private canvas=document.createElement('canvas')
 private toggle=document.createElement('input')
 private active?:AbortController
 private last=-Infinity
 private result?:{at:number;box:RacketObservation;hand:PoseFrame['handedness']}
 private status=document.createElement('p')
 private indicator=document.createElement('button')
 constructor(){
  const club=document.querySelector('.clubNote')
  if(club)club.textContent='2 tay vợt và tối đa 12 khán giả. Chỉ gửi vùng cổ tay tới máy chủ khi bạn bật AI. Đối thủ và khán giả không nhận ảnh.'
  this.canvas.width=this.canvas.height=160
  const label=document.createElement('label')
  this.toggle.type='checkbox'
  this.toggle.id='privateVision'
  this.toggle.autocomplete='off'
  label.textContent='Tôi đồng ý gửi ảnh quanh cổ tay cho máy chủ trong phiên camera này'
  label.append(this.toggle)
  const info=document.createElement('p')
  info.textContent='AI vợt 5 điểm trên máy chủ '+location.host+'. Ảnh 160 × 160 có thể chứa mặt hoặc cảnh phòng. Máy chủ xử lý trong bộ nhớ, không lưu ảnh. Bỏ chọn để dừng ngay.'
  document.getElementById('autoRacket')!.after(info,label,this.status)
  this.indicator.hidden=true
  this.indicator.textContent='AI đang nhận ảnh · Dừng'
  this.indicator.id='stopVision'
  this.indicator.onclick=()=>this.stop()
  this.indicator.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);font-size:12px;z-index:50;background:#67232c;color:white'
  document.body.append(this.indicator)
  this.toggle.onchange=()=>{
   if(!this.toggle.checked)this.stop()
   else{
    this.indicator.hidden=false
    this.status.textContent='Đã bật AI · Chờ thấy cổ tay, vai và hông'
   }
  }
 }
 stop(){
  this.toggle.checked=false
  this.indicator.hidden=true
  this.active?.abort()
  this.active=this.result=undefined
  this.status.textContent=''
  this.canvas.width=160
 }
 observation(f:PoseFrame){
  const m=this.result
  if(!this.toggle.checked||!m||m.hand!==f.handedness||f.captureMs<m.at||f.captureMs-m.at>140)return
  const p=f.landmarks[f.handedness==='right'?16:15],butt=m.box.points?.butt
  if(p&&p.visibility>.55&&butt&&Math.hypot((p.x-butt.x)*f.width/f.height,p.y-butt.y)<.16)return {...m.box,observedAt:m.at}
 }
 async sample(video:HTMLVideoElement,at:number,frame?:PoseFrame){
  if(!this.toggle.checked||document.hidden||this.active||at-this.last<100||!frame||at-frame.captureMs>200)return
  const v=wristView(frame)
  if(!v)return
  const controller=this.active=new AbortController()
  this.last=at
  const timer=setTimeout(()=>controller.abort(),550)
  try{
   const ctx=this.canvas.getContext('2d',{willReadFrequently:true})!
   ctx.fillStyle='#727272'
   ctx.fillRect(0,0,160,160)
   ctx.drawImage(video,v.x*frame.width,v.y*frame.height,v.w*frame.width,v.h*frame.height,0,0,160,160)
   const rgba=ctx.getImageData(0,0,160,160).data
   ctx.clearRect(0,0,160,160)
   const rgb=new Uint8Array(160*160*3)
   for(let i=0;i<160*160;i++)for(let c=0;c<3;c++)rgb[3*i+c]=rgba[4*i+c]
   const response=await fetch('/api/racket',{method:'POST',body:rgb,credentials:'omit',mode:'same-origin',
    cache:'no-store',redirect:'error',signal:controller.signal,
    headers:{'Content-Type':'application/octet-stream','X-Racket-Consent':'session'}})
   if(!response.ok)throw Error()
   const out=await response.json()
   if(controller!==this.active)return
   if(!Array.isArray(out)||out.length!==20||!out.every(Number.isFinite))throw Error()
   const [b]=decode(new Float32Array(out),1,160,160,160,.5,.45)
   const box=b?.points&&projectBox(b,v)
   this.result=box?{at,box,hand:frame.handedness}:undefined
   this.status.textContent='AI đang nhận ảnh · '+Math.round(performance.now()-at)+' ms'
  }catch{
   if(this.active===controller){this.stop();this.status.textContent='Đã dừng gửi ảnh do mất kết nối. Vẫn chơi bằng tay.'}
  }finally{
   clearTimeout(timer)
   if(this.active===controller)this.active=undefined
  }
 }
}

import type { GestureEvent } from '../gestures/recognizer'
import type { PoseFrame } from '../vision/types'
import type { Quad } from '../calibration/mapping'
export type Clip={schema:1;session:string;id:string;action:string;direction:string;quad:Quad;frames:PoseFrame[];predictions:GestureEvent[]}
export class Recorder {
  clip?:Clip
  active=false
  private session=crypto.randomUUID()
  private zero?:number
  start(quad:Quad,action:string,direction:string) {
    this.clip={schema:1,session:this.session,id:crypto.randomUUID(),action,direction,quad:structuredClone(quad),frames:[],predictions:[]}
    this.zero=undefined;this.active=true
  }
  stop(){this.active=false}
  clear(){this.stop();this.clip=undefined}
  add(frame:PoseFrame,events:readonly GestureEvent[]){
    if(!this.active||!this.clip)return
    this.zero??=frame.captureMs
    if(frame.captureMs-this.zero>60000){this.stop();return}
    this.clip.frames.push({...frame,captureMs:frame.captureMs-this.zero})
    this.clip.predictions.push(...events.map(e=>({...e,captureMs:e.captureMs-this.zero!})))
  }
}
const header='schema,session,id,action,direction,quad,seq,ms,width,height,hand,point,x,y,z,visibility,missing,racket,predictions'
export function csv(clip:Clip) {
  return header+'\n'+clip.frames.flatMap(f=>Array.from({length:33},(_,i)=>{
    const point=f.landmarks[i]
    return [1,clip.session,clip.id,clip.action,clip.direction,JSON.stringify(clip.quad),f.seq,f.captureMs,f.width,f.height,f.handedness,i,point?.x,point?.y,point?.z,point?.visibility,point?0:1,
      i===0&&f.racket?JSON.stringify(f.racket):'',i===0?JSON.stringify(clip.predictions.filter(e=>e.captureMs===f.captureMs)):'']
      .map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')
  })).join('\n')
}
function parseCsv(text:string):Clip {
  const [first,...lines]=text.trimEnd().split(/\r?\n/)
  if(first!==header||!lines.length||lines.length>330_000)throw Error('Định dạng CSV không hợp lệ')
  const rows=lines.map(line=>Array.from(line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),match=>match[1].replaceAll('""','"')))
  const firstRow=rows[0]
  const [,session,id,action,direction,quad]=firstRow
  const clip:Clip={schema:1,session,id,action,direction,quad:JSON.parse(quad),frames:[],predictions:[]}
  let base:PoseFrame|undefined
  let points:PoseFrame['landmarks'][number][]=[]
  for(const row of rows){
    if(row.length!==19||row[0]!=='1'||row[2]!==id)throw Error('Hàng CSV không hợp lệ')
    const seq=Number(row[6]),index=Number(row[11]),missing=row[16]==='1'
    if(index===0){
      if(base)clip.frames.push({...base,landmarks:points})
      points=[]
      base={seq,captureMs:Number(row[7]),width:Number(row[8]),height:Number(row[9]),
        handedness:row[10]==='left'?'left':'right',landmarks:[],racket:row[17]?JSON.parse(row[17]):undefined}
      if(row[18])clip.predictions.push(...JSON.parse(row[18]))
    }
    if(!base||seq!==base.seq||index<0||index>=33||!Number.isInteger(index))throw Error('Mẫu CSV không hợp lệ')
    if(!missing)points[index]={x:Number(row[12]),y:Number(row[13]),z:Number(row[14]),visibility:Number(row[15])}
  }
  if(base)clip.frames.push({...base,landmarks:points})
  return clip
}
export function replay(text:string,consume:(frame:PoseFrame)=>void) {
  const source=text.trimStart()
  const clip:Clip=source.startsWith('{')?JSON.parse(source):parseCsv(source)
  if(clip.schema!==1||!Array.isArray(clip.frames)||clip.frames.length>10000)throw Error('Tệp ghi không hợp lệ')
  let last=-1
  for(const f of clip.frames){
    if(!Number.isFinite(f.captureMs)||f.captureMs<last||!Array.isArray(f.landmarks)||f.landmarks.length>33)throw Error('Mẫu tư thế không hợp lệ')
    last=f.captureMs
  }
  for(const f of clip.frames)consume(f)
  return clip.frames.length
}
export function download(name:string,text:string,type:string) {
  const url=URL.createObjectURL(new Blob([text],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

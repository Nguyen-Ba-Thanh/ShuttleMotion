import type {Shot} from '../sim/drill'
import type {PoseFrame} from '../vision/types'

export const labels:Record<Shot,string>={smash:'Đập cầu',clear:'Phông cầu',drop:'Bỏ nhỏ',drive:'Tạt cầu',lift:'Nâng cầu',serve:'Giao cầu'}
export const cues={
 clean:['Nhịp ổn định','Thử lặp lại cùng biên độ rồi về tư thế chờ.'],
 low:['Tay vợt còn thấp','Đón cầu cao hơn vai. Tập chậm nhịp đưa tay lên trước khi tăng tốc.'],
 elbow:['Chuẩn bị muộn','Đưa khuỷu tay lên gần ngang vai trong nhịp chuẩn bị.'],
 lift:['Thiếu đà đi lên','Đưa tay vợt xuống dưới cầu rồi đi từ thấp lên cao.'],
 drive:['Tay vung quá rộng','Thu gọn biên độ, giữ vợt phía trước trong pha tạt nhanh.'],
 block:['Vung hãm quá rộng','Đặt vợt trước thân và chạm gọn để cầu vừa qua mép lưới.'],
 serve:['Hai tay còn cách xa','Giữ tay thả cầu ổn định, đưa vợt về phía tay đó khi thả.'],
 still:['Chưa thấy rõ nhịp vung','Thử lại với cả khuỷu và cổ tay trong khung.'],
 small:['Vai quá nhỏ trong ảnh','Đứng gần camera hơn hoặc phóng vùng người tập trong video.'],
 hidden:['Không thấy rõ tay vợt','Kiểm tra tay thuận và giữ vai, khuỷu, cổ tay trong khung.'],
 gap:['Thiếu khung hình','Giữ cả hai vai, khuỷu và cổ tay trong khung từ trước đến sau khi đánh.'],
 angle:['Góc nhìn chưa rõ','Để vai và tay vợt hiện rõ hơn, tránh che tay trước thân.'],
} as const
export type Issue=keyof typeof cues
export type XY={x:number;y:number}
// Racket side first. No face, absolute position, timestamps or device IDs in a clip.
export type Pose={arm:XY;other:XY;elbow:XY;wrist:XY;free?:XY;balance?:XY;hip?:XY}
export type Sample={ms:number;pose?:Pose;confidence:number;scale:number;reason?:'small'|'hidden'|'angle'}
export type Trace={t:number;pose:Pose}[]
export type Metrics={height:number;rise:number;span:number;elbow:number;gap?:number}
export type Review={shot:Shot;soft?:boolean;issue:Issue;trace:Trace;quality:number;metrics?:Metrics}
export const distance=(a:XY,b:XY)=>Math.hypot(a.x-b.x,a.y-b.y)
const finite=(v:number)=>Number.isFinite(v)
export function observe(f:PoseFrame):Sample{
 const empty:Sample={ms:f.captureMs,confidence:0,scale:0,reason:'hidden'}
 const pts=f.landmarks
 const right=f.handedness==='right'
 const sign=right?-1:1
 const side=(n:number)=>pts[right?n:n-1]
 const away=(n:number)=>pts[right?n-1:n]
 const ok=(p:typeof pts[number])=>p&&finite(p.x)&&finite(p.y)&&finite(p.visibility)&&p.visibility>=.6&&p.visibility<=1&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
 const a=side(12),b=away(12),e=side(14),w=side(16)
 if(![a,b,e,w].every(ok)||!finite(f.width)||!finite(f.height)||f.height<=0||f.width<=0)return empty
 const aspect=f.width/f.height
 const scale=Math.hypot((a.x-b.x)*aspect,a.y-b.y)
 if(scale<.065)return {...empty,reason:'small'}
 if(Math.abs(a.x-b.x)*aspect<scale*.52)return {...empty,reason:'angle'}
 const normalized=(p:typeof a)=>({x:sign*(p.x-(a.x+b.x)/2)*aspect/scale,y:((a.y+b.y)/2-p.y)/scale})
 const pose:Pose={arm:normalized(a),other:normalized(b),wrist:normalized(w),elbow:normalized(e)}
 if(distance(pose.arm,pose.elbow)>1.86||distance(pose.wrist,pose.elbow)>1.86)return {...empty,reason:'angle'}
 if(ok(away(14)))pose.free=normalized(away(14))
 if(ok(away(16)))pose.balance=normalized(away(16))
 if(ok(side(24))&&ok(away(24))){
  const x=normalized(side(24)),y=normalized(away(24))
  pose.hip={x:(x.x+y.x)/2,y:(x.y+y.y)/2}
 }
 return {ms:f.captureMs,pose,confidence:Math.min(...[a,b,e,w].map(p=>p.visibility)),scale}
}

export function analyse(shot:Shot,anchor:number,samples:readonly Sample[],soft=false):Review{
 const fail=(issue:Issue):Review=>({shot,issue,trace:[],quality:0})
 const window=samples.filter(p=>Math.abs(p.ms-anchor)<=380)
 const seen=window.filter((p):p is Sample&{pose:Pose}=>!!p.pose)
 if(!Number.isFinite(anchor)||seen.length<7||seen.length<window.length*.72||
    seen[0].ms>anchor-190||seen.at(-1)!.ms<anchor+145||
    !seen.some(p=>Math.abs(p.ms-anchor)<=65)){
  for(const reason of ['small','hidden','angle'] as const){
   if(window.filter(f=>f.reason===reason).length>=Math.max(2,.25*window.length))return fail(reason)
  }
  return fail('gap')
 }
 for(let i=1;i<seen.length;i++){
  const p=seen[i],prev=seen[i-1],dt=p.ms-prev.ms
  if(dt<=0||dt>135)return fail('gap')
  if(Math.abs(Math.log(p.scale/prev.scale))>.39||distance(p.pose.wrist,prev.pose.wrist)>.33+dt*.033)return fail('angle')
 }
 const trace=seen.map(p=>({t:Math.round(p.ms-anchor),pose:p.pose}))
 const before=trace.filter(p=>p.t<=-60)
 const during=trace.filter(p=>Math.abs(p.t)<=140)
 const after=trace.filter(p=>p.t>=80)
 if(before.length<2||during.length<2||!after.length)return fail('gap')
 const values=trace.map(p=>p.pose.wrist)
 const spread=(v:number[])=>Math.max(...v)-Math.min(...v)
 const span=Math.hypot(spread(values.map(p=>p.x)),spread(values.map(p=>p.y)))
 const peak=(parts:Trace,which:'wrist'|'elbow')=>Math.max(...parts.map(({pose:p})=>p[which].y-p.arm.y))
 const height=peak(during,'wrist'),elbow=peak(before,'elbow')
 const rise=peak([...during,...after],'wrist')-Math.min(...before.map(({pose:p})=>p.wrist.y-p.arm.y))
 const gaps=during.flatMap(({pose:p})=>p.balance?[distance(p.wrist,p.balance)]:[])
 if(shot==='serve'&&gaps.length<2)return fail('gap')
 if(span<.16)return fail('still')
 const metrics={span,rise,height,elbow,gap:gaps.length?Math.min(...gaps):undefined}
 const quality=Math.round(seen.reduce((n,p)=>n+p.confidence,0)/window.length*100)
 // Broad 2D cues for practice. A landmark is neither the racket head nor the shuttle.
 let issue:Issue='clean'
 if(shot==='serve'){if(metrics.gap!>1.38)issue='serve'}
 else if(shot==='lift'){if(rise<.32)issue='lift'}
 else if(shot==='drive'){if(span>1.95)issue='drive'}
 else if(shot==='drop'&&soft){if(span>1.6)issue='block'}
 else if(height<.47)issue='low'
 else if(elbow<-.32)issue='elbow'
 return {shot,issue,metrics,quality,trace,...(shot==='drop'&&soft?{soft:true}:{})}
}

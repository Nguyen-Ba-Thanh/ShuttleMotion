import {clamp} from '../sim/court'
import type {Vec} from '../sim/court'
export type Landmark=Vec&{visibility?:number}
export type Observation={t:number,weight:number,values:number[]}
export type Track=number[][]
// All axes refer to a right-handed player facing -Z. Normalize by torso length.
// Keep only relative, dimensionless pose information. No heads or images.
export function features(points:Landmark[],t:number,left=false):Observation|undefined{
 if(points.length<29)return
 const at=(i:number)=>points[left?i+(i%2?1:-1):i]
 const quality=[11,12,13,14,15,16,23,24,25,26,27,28].reduce((s,i)=>s+(at(i).visibility??1),0)/12
 if(quality<.55||(at(16).visibility??1)<.35)return
 const length=Math.hypot(...(['x','y','z'] as const).map(k=>(at(11)[k]+at(12)[k]-at(23)[k]-at(24)[k])/2))
 if(length<.24||length>.82)return
 const scale=.51/length
 const rear=(at(12).x-at(11).x)*(left?-1:1)>0
 const coord=(i:number,j:number,axis:keyof Vec)=>(at(i)[axis]-at(j)[axis])*scale*
  (axis==='y'?-1:(rear?1:-1)*(axis==='x'&&left?-1:1))
 const x=(i:number,j:number)=>coord(i,j,'x')
 const y=(i:number,j:number)=>coord(i,j,'y')
 const z=(i:number,j:number)=>coord(i,j,'z')
 const values=[
  Math.atan2(-z(12,11),Math.max(.13,x(12,11))),Math.atan2(y(12,11),.37),
  -(z(12,24)+z(11,23)),(y(23,27)+y(24,28))*.5,
  x(28,27)*.5,z(28,27)*.5,
  x(15,11),y(15,11),z(15,11),x(14,12),y(14,12),z(14,12),
  x(16,12),y(16,12),z(16,12),x(26,24),x(25,23)
 ]
 if(!values.every(Number.isFinite))return
 return {t,values,weight:quality**2}
}

// Phase-conditioned local linear regression with a Gaussian window.
// Each training sequence has its racket contact at t=0. One second per clip.
export function fit(frames:Observation[]):Track{
 if(frames.length<8||!frames.some(f=>Math.abs(f.t)<.095)||!frames.some(f=>f.t<-.1)||!frames.some(f=>f.t>.1))
  throw Error('Thiếu khung rõ trước hoặc sau lúc chạm. Chọn lại thời điểm hoặc dùng clip thấy toàn thân.')
 return Array.from({length:25},(_,i)=>{
  const t=(i-12)/24
  const near=Math.min(...frames.map(f=>Math.abs(f.t-t)))
  const width=.065+near*.4
  let a=0,b=0,c=.0008
  const u=new Float64Array(frames[0].values.length),v=new Float64Array(u.length)
  for(const f of frames){
   const d=f.t-t,w=f.weight*Math.exp(-.5*(d/width)**2)
   a+=w;b+=w*d;c+=w*d*d
   for(let j=0;j<u.length;j++){u[j]+=w*f.values[j];v[j]+=w*d*f.values[j]}
  }
  return Array.from(u,(n,j)=>Number(clamp((n*c-v[j]*b)/Math.max(1e-12,a*c-b*b),-1.4,1.4).toFixed(4)))
 })
}
export function sample(track:Track,t:number){
 const tick=clamp(t*24+12,0,24),i=Math.min(23,Math.floor(tick))
 return track[i].map((v,j)=>v+(track[i+1][j]-v)*(tick-i))
}

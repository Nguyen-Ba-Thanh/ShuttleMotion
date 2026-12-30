import type {Review} from './analysis'
import type {Retarget} from './retarget'
import {clamp} from '../sim/court'

export const keys=['Z','X','C','V','B','N'] as const
export type SkillKey=typeof keys[number]
export const kinds=['lift','clear','drop','block','drive','smash'] as const
export type Kind=typeof kinds[number]
export const baseOf=(kind:Kind)=>kind==='block'?'drop':kind
export const names:Record<Kind,string>={lift:'Nâng cầu',clear:'Phông cầu',drop:'Bỏ nhỏ cao',block:'Hãm sát lưới',drive:'Tạt cầu',smash:'Đập cầu'}
export type Plan={x:number;depth:number;loft:number;speed:number}
export const presets:Record<Kind,Plan>={
 lift:{x:-1.4,depth:6.35,loft:95,speed:100},
 clear:{x:1.45,depth:6.4,loft:89,speed:100},
 drop:{x:-1.9,depth:1.45,loft:8,speed:92},
 block:{x:.6,depth:.95,loft:0,speed:92},
 drive:{x:1.9,depth:4.8,loft:16,speed:114},
 smash:{x:-1.85,depth:4.1,loft:0,speed:118},
}
// Thirteen pose controls at equal intervals, quantized and normalized to
// racket side. No face, recording timestamps, full skeleton or image data.
type Control=[number,number,number,number,number,number]
export type Motion=Control[]
export type Technique=Plan&{kind:Kind;name:string;key:SkillKey;motion:Motion}
const steps=12
const between=(v:number,lo:number,hi:number)=>Number.isFinite(v)&&v>=lo&&v<=hi
export function sampleMotion(r:Review,shift:number):Motion|undefined{
 if(!r.metrics||r.quality<65||r.trace.length<7||!between(shift,-120,120))return
 const {trace}=r,from=trace[0].t,to=trace.at(-1)!.t
 if(shift-from<95||to-shift<95)return
 const quant=(v:number)=>Math.round(100*clamp(v,-1,1))
 return Array.from({length:steps+1},(_,i):Control=>{
  // Warp the preparation and follow-through independently around the selected beat.
  const t=shift+(i-6)/6*(i<6?shift-from:to-shift)
  const right=trace.findIndex(f=>f.t>=t)
  const b=right<0?trace.at(-1)!:trace[right],a=right<0?b:trace[Math.max(0,right-1)]
  const values=(p:typeof a.pose)=>[
   (p.arm.y-p.other.y)*2,(p.elbow.y-p.arm.y)*.85,(p.wrist.x-p.arm.x)*.75,
   (p.wrist.y-p.arm.y)*.61,p.balance?(p.balance.y-p.other.y)*.67:0,(p.elbow.x-p.arm.x)*.93
  ]
  const va=values(a.pose),vb=values(b.pose)
  return va.map((v,k)=>quant(v+(vb[k]-v)*(t-a.t)/Math.max(1,b.t-a.t))) as Control
 })
}
export function customStyle(m:Motion,phase:number):Retarget|undefined{
 const u=Math.abs(phase)
 if(u<=.065||u>=.46)return
 const f=(phase/.46+1)*6
 const i=Math.floor(f),a=m[i],b=m[i+1]
 const blend=(f-i)**2*(3-2*(f-i))
 const fade=Math.sin(Math.PI*(u-.065)/.395)**2/100
 const p=(k:number)=>fade*(a[k]+(b[k]-a[k])*blend)
 return {bank:.17*p(0),elbow:.48*p(1),balance:.34*p(4),
  sweep:.19*p(2),rise:.19*p(3),pole:.35*p(5)}
}

export const isKey=(k:string):k is SkillKey=>keys.some(key=>k===key)
export function validSkill(s:Technique){
 return !!s&&isKey(s.key)&&kinds.includes(s.kind)&&typeof s.name==='string'&&s.name===s.name.trim()
  &&s.name.length>=2&&s.name.length<=28&&!/[\p{Cc}\p{Cf}<>]/u.test(s.name)
  &&between(s.x,-2.35,2.35)&&between(s.depth,.5,6.45)&&between(s.loft,0,100)&&between(s.speed,80,120)
  &&Array.isArray(s.motion)&&s.motion.length===13&&s.motion.every(row=>
   Array.isArray(row)&&row.length===6&&row.every(v=>Number.isInteger(v)&&Math.abs(v)<=100))
}
export function readSkills(raw:string):Technique[]{
 try{
  if(raw.length>16384)return []
  const items=JSON.parse(raw)
  if(!Array.isArray(items)||items.length>keys.length)return []
  const found=new Set<SkillKey>()
  return items.filter((s:Technique)=>{
   if(!validSkill(s)||found.has(s.key))return false
   found.add(s.key)
   return true
  })
 }catch{return []}
}

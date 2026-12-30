import {strokes,type Shot} from '../sim/drill'
import {clamp} from '../sim/court'
import {cues,type Issue,type Review,type Trace} from './analysis'

export const variants={
 cut:{base:'drop',name:'Chém chéo',goal:3,key:'D',detail:'Đưa cầu sát biên đối diện, rơi gần lưới.'},
 punch:{base:'clear',name:'Phông tấn công',goal:4,key:'S',detail:'Đường cầu thấp và nhanh hơn, ép đối thủ lùi sâu.'},
 push:{base:'drive',name:'Đẩy vào góc',goal:5,key:'W',detail:'Đẩy nhanh vào góc giữa sân, ngắn hơn cú tạt.'},
} as const
export type Variant=keyof typeof variants
export const choices=Object.keys(variants) as Variant[]
// Six scalar deviations, in shoulder widths. No reconstructable frame sequence.
type Style=[number,number,number,number,number,number]
type Stats={hits:number;attempts:number;good:number;graded:number;skipped:number;issues:Partial<Record<Issue,number>>;recent:Issue[];styles:Style[]}
export type Profile=Record<Shot,Stats>
export function newProfile():Profile{
 const profile={} as Profile
 for(const s of strokes)profile[s]={hits:0,attempts:0,good:0,graded:0,skipped:0,issues:{},recent:[],styles:[]}
 return profile
}
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=1e8
const known=(x:unknown):x is Issue=>typeof x==='string'&&Object.hasOwn(cues,x)
export function decode(data:string):Profile{
 const p=newProfile()
 try{
  const parsed=JSON.parse(data)
  for(const shot of strokes){
   const r=parsed?.[shot] as Stats
   if(!r||![r.hits,r.attempts,r.good,r.graded,r.skipped].every(integer)||r.hits>r.attempts||r.good>r.graded||
      !Array.isArray(r.styles)||r.styles.length>9||r.styles.length>r.good||
      !r.styles.every(s=>Array.isArray(s)&&s.length===6&&s.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))||
      !Array.isArray(r.recent)||r.recent.length>12||!r.recent.every(known))continue
   const issues=Object.fromEntries(Object.entries(r.issues).filter(([k,v])=>known(k)&&integer(v)))
   p[shot]={hits:r.hits,attempts:r.attempts,good:r.good,graded:r.graded,skipped:r.skipped,styles:r.styles,recent:r.recent,issues}
  }
  return p
 }catch{return newProfile()}
}
export function unlocked(p:Profile,id:Variant){
 const {base,goal}=variants[id]
 return p[base].hits>=goal
}
export const median=(xs:number[])=>xs.length?xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)]:0
function signature(trace:Trace):Style{
 const values=(before:boolean)=>{
  const frames=trace.filter(({t})=>before?t<=-80:t>=80).map(f=>f.pose)
  const quant=(x:number)=>Math.round(clamp(x,-1,1)*100)/100
  return [
   quant(median(frames.map(p=>p.arm.y-p.other.y))),
   quant(median(frames.map(p=>p.elbow.y-p.arm.y))),
   quant(median(frames.flatMap(p=>p.balance?[p.balance.y-p.other.y]:[])))
  ]
 }
 return [...values(true),...values(false)] as Style
}
export function record(p:Profile,shot:Shot,hit:boolean,review?:Review){
 const played=p[shot]
 played.attempts++
 if(hit)played.hits++
 if(!review)return
 const r=p[review.shot]
 if(!review.metrics){r.skipped++;return}
 r.graded++
 const issue=review.issue
 r.recent.push(issue)
 if(r.recent.length>12)r.recent.shift()
 if(issue!=='clean'){r.issues[issue]=(r.issues[issue]??0)+1;return}
 r.good++
 if(hit&&!review.soft&&review.quality>=75&&review.shot===shot&&review.trace.length>=7){
  r.styles.push(signature(review.trace))
  if(r.styles.length>9)r.styles.shift()
 }
}
export type StyleOffset={bank:number;elbow:number;balance:number}
export function styleAt(p:Profile,shot:Shot,phase:number):StyleOffset|undefined{
 const rows=p[shot].styles
 const t=Math.abs(phase)
 if(rows.length<3||t<=.065||t>=.46)return
 const weight=Math.sin(Math.PI*(t-.065)/.395)**2
 const offset=(i:number)=>weight*median(rows.map(row=>row[i+(phase<0?0:3)]))
 return {bank:clamp(.54*offset(0),-.16,.16),elbow:.52*offset(1),balance:.32*offset(2)}
}

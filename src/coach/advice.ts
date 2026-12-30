import type {Entry} from './session'
import {strokes,type Shot} from '../sim/drill'
import {cues,labels,type Issue} from './analysis'
import {choices,variants,type Profile} from './profile'

type Advice={shot:Shot;issue?:Issue;text:string}
export function recommend(p:Profile):Advice|undefined{
 let result:Advice|undefined,best=1
 for(const shot of strokes){
  const latest=p[shot].recent.slice(-5)
  for(const issue of new Set(latest)){
   const n=latest.filter(i=>i===issue).length
   if(issue==='clean'||n<=best)continue
   best=n
   result={shot,issue,text:labels[shot]+' · '+n+'/'+latest.length+' lượt gần đây. '+cues[issue][1]}
  }
 }
 if(result)return result
 let fewest=Infinity
 for(const id of choices){
  const {base,name,goal}=variants[id]
  const stats=p[base],remaining=goal-stats.hits
  if(stats.attempts&&remaining>0&&remaining<fewest){
   result={shot:base,text:'Thêm '+remaining+' cú '+labels[base].toLowerCase()+' hợp lệ để mở '+name+'.'}
   fewest=remaining
  }
 }
 return result
}
export function trend(p:Profile,preferred:Shot){
 const shot=[preferred,...strokes].find(s=>p[s].recent.length>=6)
 if(!shot)return 'Tập 6 lượt cùng một cú bằng camera để so sánh hai nhóm 3 lượt.'
 const recent=p[shot].recent
 const clean=(xs:Issue[])=>xs.filter(v=>v==='clean').length
 return labels[shot]+' · 3 lượt trước ổn định '+clean(recent.slice(-6,-3))+'/3, gần nhất '+clean(recent.slice(-3))+'/3.'
}
export class RoundNotes{
 private graded=0
 private stable=0
 private skipped=0
 private awards=new Set<string>()
 private cues=new Map<Issue,number>()
 add(e:Entry){
  if(e.newSkill)this.awards.add('Đã mở '+variants[e.newSkill].name)
  if(e.learned)this.awards.add('Đã học dáng '+labels[e.shot].toLowerCase())
  if(e.review){
   if(!e.review.metrics){this.skipped++;return}
   this.graded++
   const issue=e.review.issue
   if(issue==='clean')this.stable++
   else this.cues.set(issue,(this.cues.get(issue)??0)+1)
  }
 }
 text(){
  const most=[...this.cues.entries()].sort((a,b)=>b[1]-a[1])[0]
  const lines=[...this.awards]
  if(this.graded)lines.push('Ổn định '+this.stable+'/'+this.graded)
  if(this.skipped)lines.push('Bỏ qua '+this.skipped+' lượt thiếu tín hiệu')
  if(most)lines.push(cues[most[0]][0]+' ×'+most[1])
  return lines.join(' · ')
 }
}
export function summary(p:Profile){
 const issues=['low','elbow','lift','serve','drive','block'] as const
 return ['stroke,legal,commands,stable,graded,skipped,samples,low_arm_cue,late_elbow,flat_lift,wide_serve,wide_drive,wide_block',
  ...strokes.map(s=>{
   const r=p[s]
   return [s,r.hits,r.attempts,r.good,r.graded,r.skipped,r.styles.length,...issues.map(i=>r.issues[i]??0)].join(',')
  })
 ].join('\r\n')
}

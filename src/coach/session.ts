import type {Hand,PoseFrame} from '../vision/types'
import type {Swing,Shot} from '../sim/drill'
import {analyse,observe,type Sample,type Review} from './analysis'
import {choices,decode,newProfile,record,styleAt,unlocked,variants,type Variant} from './profile'

import {validSkill,readSkills,type Technique,type SkillKey} from './technique'

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
export type Entry={shot:Shot;hit:boolean;review?:Review;skill?:Variant;newSkill?:Variant;learned:boolean}
type Pending={id:string;soft:boolean;shot:Shot;anchor?:number;review?:Review}
const prefix='sm.coach.1'
export class Session{
 private window:Sample[]=[]
 private pending?:Pending
 private library=new Map<string,Technique[]>()
 get skills():readonly Technique[]{return this.enabled?this.library.get(this.key)??[]:[]}
 byKey(key:string){return this.skills.find(item=>item.key===key)}
 saveSkill(skill:Technique,replace?:SkillKey){
  if(!this.enabled||!validSkill(skill)||(replace&&!this.byKey(replace))||
     (replace!==skill.key&&this.byKey(skill.key)))return false
  const next=this.skills.filter(s=>s.key!==replace)
  next.push(structuredClone(skill))
  this.library.set(this.key,next)
  this.write(this.key+'.skills',JSON.stringify(next))
  return true
 }
 deleteSkill(key:SkillKey){
  if(!this.enabled)return
  const next=this.skills.filter(s=>s.key!==key)
  this.library.set(this.key,next)
  this.write(this.key+'.skills',next.length?JSON.stringify(next):undefined)
 }
 private cache=new Map<string,{data:ReturnType<typeof newProfile>;skill?:Variant}>()
 slot=0
 hand:Hand='right'
 enabled=false
 personalize=true
 persistent:boolean
 profile=newProfile()
 history:Entry[]=[]
 equipped?:Variant
 onEntry?:(entry:Entry)=>void
 constructor(private store?:Store){
  this.persistent=!!store
  try{
   this.enabled=store?.getItem(prefix+'.on')==='1'
   this.personalize=store?.getItem(prefix+'.style')!=='0'
   const slot=Number(store?.getItem(prefix+'.slot'))
   if(this.enabled)this.select(slot,'right')
  }catch{this.persistent=false}
 }
 private get key(){return prefix+'.'+this.slot+'.'+this.hand}
 private write(key:string,value?:string){
  try{
   if(value===undefined)this.store?.removeItem(key)
   else this.store?.setItem(key,value)
  }catch{this.persistent=false}
 }
 select(slot:number,hand:Hand){
  this.interrupt();this.history=[]
  this.slot=[0,1,2].includes(slot)?slot:0;this.hand=hand
  this.profile=newProfile();this.equipped=undefined
  if(!this.enabled)return
  this.write(prefix+'.slot',String(this.slot))
  if(!this.library.has(this.key)){
   try{this.library.set(this.key,readSkills(this.store?.getItem(this.key+'.skills')??'[]'))}
   catch{this.persistent=false}
  }
  const temp=this.cache.get(this.key)
  if(temp){this.profile=temp.data;this.equipped=temp.skill;return}
  try{
   this.profile=decode(this.store?.getItem(this.key)??'')
   const stored=this.store?.getItem(this.key+'.skill')
   this.equipped=choices.find(id=>id===stored&&unlocked(this.profile,id))
  }catch{this.persistent=false}
 }
 enable(on:boolean){
  this.enabled=on;this.write(prefix+'.on',on?'1':'0')
  this.select(this.slot,this.hand)
 }
 setStyle(on:boolean){
  this.personalize=on;this.write(prefix+'.style',on?'1':'0')
 }
 erase(){
  this.interrupt();this.history=[];this.profile=newProfile();this.equipped=undefined
  this.library.delete(this.key);this.write(this.key+'.skills')
  this.cache.delete(this.key);this.write(this.key);this.write(this.key+'.skill')
 }
 eraseAll(){
  this.enable(false)
  for(const slot of [0,1,2])for(const hand of ['left','right']){
   const key=prefix+'.'+slot+'.'+hand
   this.write(key);this.write(key+'.skill');this.write(key+'.skills')
  }
  for(const key of ['on','style','slot'])this.write(prefix+'.'+key)
  this.slot=0;this.personalize=true;this.cache.clear();this.library.clear()
 }
 equip(id?:Variant){
  if(!this.enabled||id&&!unlocked(this.profile,id))return false
  this.equipped=id
  this.cache.set(this.key,{data:this.profile,skill:id})
  this.write(this.key+'.skill',id)
  return true
 }
 modifier(shot:Shot){
  const id=this.equipped
  return this.enabled&&id&&variants[id].base===shot&&unlocked(this.profile,id)?id:undefined
 }
 style(shot:Shot,phase:number){
  if(this.enabled&&this.personalize)return styleAt(this.profile,shot,phase)
 }
 interrupt(){this.pending=undefined;this.window=[]}
 push(frame:PoseFrame){
  if(!this.enabled||this.hand!==frame.handedness||!Number.isFinite(frame.captureMs))return
  const t=frame.captureMs,last=this.window.at(-1)?.ms
  if(last!==undefined&&t<=last)return
  this.window.push(observe(frame))
  while(this.window.length>180||this.window[0].ms<t-1150)this.window.shift()
  const p=this.pending
  if(p&&!p.review&&p.anchor!==undefined&&t-p.anchor>=340)p.review=analyse(p.shot,p.anchor,this.window,p.soft)
 }
 bind(s:Swing,requested:Shot,anchor?:number){
  if(!this.enabled||s.id==='reflex'||s.id===this.pending?.id)return
  this.pending={id:s.id,shot:requested,anchor,soft:s.touch!==undefined}
 }
 finish(s:Swing,hit:boolean){
  const item=this.pending
  if(!item||item.id!==s.id||!this.enabled||s.id==='reflex')return
  this.pending=undefined
  const review=item.review??(item.anchor!==undefined?analyse(item.shot,item.anchor,this.window,item.soft):undefined)
  const goal=choices.find(id=>variants[id].base===s.shot&&!unlocked(this.profile,id))
  const old=this.profile[s.shot].styles.length
  record(this.profile,s.shot,hit,review)
  const entry:Entry={shot:s.shot,hit,review,skill:this.modifier(s.shot),
   newSkill:goal&&unlocked(this.profile,goal)?goal:undefined,
   learned:old<3&&this.profile[s.shot].styles.length>=3}
  this.cache.set(this.key,{data:this.profile,skill:this.equipped})
  this.write(this.key,JSON.stringify(this.profile))
  this.history.unshift(entry)
  this.history.length=Math.min(this.history.length,12)
  this.onEntry?.(entry)
 }
}

import {expect,test} from 'vitest'
import {outgoing} from './shots'
import {Drill,type Shot,type Swing} from './drill'
import {roster} from './profiles'
import {choices,variants} from '../coach/profile'
import {Duel} from './duel'

test('all three modifiers produce distinct playable arcs with the same solver as forecast',()=>{
 for(const skill of choices){
  const shot=variants[skill].base
  const swing:Swing={id:'hit',shot,at:1,lane:0,skill}
  for(const x of [-1.5,1.5])for(const z of [2,4.8]){
   const start={x,y:shot==='drive'?1.55:2.5,z}
   const plain=outgoing(start,{...swing,skill:undefined},0,5.6,shot==='drive'?1.1:1.85)
   const v=outgoing(start,swing,0,5.6,1.85)
   expect(v.path.end).toBe('in')
   const end=v.path.points.at(-1)!
   if(skill==='cut')expect(end.x*Math.sign(x)).toBeLessThan(-1.8)
   if(skill==='push')expect(-end.z).toBeLessThan(4.5)
   if(skill==='punch'){
    expect(-end.z).toBeGreaterThan(6)
    expect(v.path.points.length).toBeLessThan(plain.path.points.length)
   }
   let terminal
   for(let i=0;i<720&&!terminal;i++)terminal=v.flight.advance()
   expect(v.flight.p).toEqual(end)
  }
 }
})
test('guided feeds deliver repeated clean contacts and one verdict per ball at several render rates',()=>{
 for(const shot of ['drop','drive','clear','lift','smash','serve'] as Shot[])for(const fps of [30,60,120]){
  const g=new Drill(shot==='serve'?'serve':'defense',roster[0].levels)
  g.focus=shot
  g.settings.limit=3;g.settings.pattern='center';g.settings.depth=false
  const list:string[]=[]
  g.outcome=(s,valid)=>list.push(s.shot+':'+valid)
  for(let i=0;i<fps*32&&list.length<3;i++){
   g.tick(1/fps)
   if((g.phase==='ready'&&shot==='serve'||g.phase==='feed'&&g.readyToHit(.05))&&!g.swing)
    g.input({shot,id:String(i),at:g.time,lane:0})
  }
  expect(list,shot+' '+fps).toEqual(Array(3).fill(shot+':true'))
 }
})
test.each([30,60,120])('bot rallies settle each manual command once at %i Hz',fps=>{
 const duel=new Duel(roster[0].levels,5,2,42)
 const home=duel.sides[0]
 const resolved=new Set<string>()
 const sent=new Set<string>()
 let approved=0
 home.outcome=(s,legal)=>{
  if(s.id==='reflex')return
  expect(sent.has(s.id)).toBe(true)
  expect(resolved.has(s.id)).toBe(false)
  resolved.add(s.id)
  if(legal)approved++
 }
 for(let n=0;n<fps*150&&duel.winner<0;n++){
  if(home.phase==='ready'&&duel.server===0)duel.command(0,'serve',0)
  if(home.phase==='feed'){
   home.target={...home.cue}
   if(!home.swing&&home.readyToHit(.04))duel.command(0,'drive',.36,0,0,1,'push')
  }
  if(home.swing&&home.swing.id!=='reflex')sent.add(home.swing.id)
  duel.tick(1/fps)
 }
 expect(duel.winner).toBeGreaterThanOrEqual(0)
 expect(approved).toBeGreaterThan(2)
 expect(resolved).toEqual(sent)
})
test('online and computer sides never receive a skill',()=>{
 const duel=new Duel(roster[0].levels,5,-1)
 const g=duel.sides[0]
 g.phase='feed';g.assist=false
 duel.command(0,'drop',0,0,0,1,'cut')
 expect(g.swing?.skill).toBeUndefined()
})

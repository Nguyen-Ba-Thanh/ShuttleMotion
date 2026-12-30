import {test,expect} from 'vitest'
import {Flight} from './court'
import {Drill} from './drill'
import {roster} from './profiles'
function run(fps:number,assist:boolean,jump=false){
 const g=new Drill('defense',roster[0].levels)
 g.assist=assist
 g.settings.pattern='center'
 while(g.time<4.72)g.tick(1/fps)
 g.input({id:'a',at:g.time,shot:'drive',lane:0})
 if(jump)g.jump()
 while(g.time<6.8)g.tick(1/fps)
 return g.returns
}
test.each([30,60,120])('buffered block at %i fps',fps=>{
 expect(run(fps,true)).toBe(1)
 expect(run(fps,false)).toBe(0)
 expect(run(fps,true,true)).toBe(0)
})
test('assistance preserves handedness and bounds the correction to twelve centimeters',()=>{
 for(const hand of [-1,1]){
  const g=new Drill('defense',roster[0].levels,42,hand)
  g.phase='feed'
  g.flight=new Flight({x:.62*hand,y:1.65,z:2.6},{x:0,y:0,z:5})
  g.input({id:'reach',at:0,shot:'drive',lane:hand})
  const correction=g.swing!.adjustment!
  expect(Math.hypot(correction.x,correction.y,correction.z)).toBeLessThanOrEqual(.120001)
  expect(g.swing!.lane).toBe(hand)
  g.pause(true)
  expect(g.swing).toBeUndefined()
 }
})
test('a high shot needs an appropriate takeoff time',()=>{
 function shot(elapsed:number){
  const g=new Drill('defense',{...roster[0].levels,jump:5})
  g.jump()
  for(let i=0;i<Math.round(elapsed*120);i++)g.tick(1/120)
  g.phase='feed'
  g.flight=new Flight({x:.4,y:3.29,z:3.12},{x:0,y:0,z:6})
  g.input({id:'jump',at:g.time,shot:'smash',lane:0})
  g.tick(.11)
  return g.phase
 }
 expect(shot(.34)).toBe('return')
 expect(shot(.69)).toBe('return')
 expect(shot(.82)).toBe('feed')
})
test.each([.68,1.55,2.55])('one-button receive adapts to a reachable shuttle at %s m',height=>{
 const g=new Drill('defense',roster[0].levels)
 g.phase='feed'
 g.flight=new Flight({x:.4,y:height+.05,z:2.65},{x:0,y:0,z:6})
 g.input({id:'simple',shot:'drive',at:0,lane:0})
 g.tick(.22)
 expect(g.phase).toBe('return')
})
test('assistance does not return a distant shuttle, or rescue a low one in flight',()=>{
 for(const wide of [true,false]){
  const g=new Drill('defense',roster[0].levels)
  if(!wide){g.jump();g.tick(.24)}
  g.phase='feed'
  g.flight=new Flight({x:wide?2.1:.4,y:.75,z:2.65},{x:0,y:0,z:6})
  g.input({id:'simple',shot:'drive',at:g.time,lane:0})
  g.tick(.22)
  expect(g.phase).toBe('feed')
 }
})


test.each([30,60,120])('a full center drill supports assisted returns at %i fps',fps=>{
 const game=new Drill('defense',roster[0].levels)
 game.settings.pattern='center'
 game.settings.limit=6
 let phase=game.phase,feedAt=0
 const shots:string[]=[]
 while(game.time<60&&game.phase!=='results'){
  game.tick(1/fps)
  if(game.phase==='feed'){
    if(phase!=='feed')feedAt=game.time
    game.target={...game.cue}
    if(!game.swing&&game.time-feedAt>=1.1){
      game.input({shot:'drive',id:'button-'+game.attempts,at:game.time,lane:0})
      shots.push((game as Drill).swing?.shot??'missing')
    }
  }
  phase=game.phase
 }
 expect(shots).toHaveLength(6)
 expect(shots).toContain('clear')
 expect(shots).not.toContain('missing')
 expect(game.returns).toBe(6)
})


test('seed 42 keeps visible assisted contact in sync across render rates',()=>{
 function play(fps:number,pose:'ground'|'apex'|'late'){
  const g=new Drill('defense',{...roster[0].levels,jump:5},42)
  g.humanSingles=true
  const jump=pose!=='ground'
  if(jump)g.jump()
  const frames=pose==='apex'?fps*.4:pose==='late'?fps*5/6:0
  for(let f=0;f<frames;f++)g.tick(1/fps)
  g.phase='feed'
  g.flight=new Flight({x:.4,y:jump?3.29:1.64,z:jump?3.12:2.62},{x:0,y:0,z:6})
  g.input({id:'receive',at:g.time,shot:jump?'smash':'drive',lane:0})
  const scheduled=g.swing?.at
  const contacts=new Set<number>()
  for(let f=0;f<fps*.2;f++){
   g.tick(1/fps)
   if(g.lastContact)contacts.add(g.lastContact.at)
  }
  expect(contacts.size,pose).toBe(pose==='late'?0:1)
  if(g.lastContact)expect(Math.abs(g.lastContact.at-scheduled!)).toBeLessThanOrEqual(.009)
  return g.lastContact?Math.round(g.lastContact.at*120):null
 }
 for(const state of ['ground','apex','late'] as const){
  const reference=play(120,state)
  expect(play(30,state)).toBe(reference)
  expect(play(60,state)).toBe(reference)
 }
})

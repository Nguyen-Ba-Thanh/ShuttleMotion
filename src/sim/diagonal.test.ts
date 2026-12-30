import {expect,test} from 'vitest'
import {Drill,racket} from './drill'
import {Flight,solve,distance} from './court'
import {roster} from './profiles'

const setup=(hand:number,x:number,y:number,z:number,t:number)=>{
 const g=new Drill('practice',roster[0].levels,42,hand)
 const origin={x:x*.75,y:y+.42,z:z-t*5.6}
 g.receive(new Flight(origin,solve(origin,{x,y,z},t)),{x,z:z+.4})
 return g
}
test.each([30,60,120])('off-hand overhead and diagonal jump at %i fps',fps=>{
 for(const hand of [-1,1]){
  const g=setup(hand,-1.05*hand,2.43,3.28,.1)
  g.input({shot:'clear',id:'reach',at:0,lane:0})
  expect(g.swing?.reach).toBeDefined()
  expect(g.swing!.reach!.x*hand).toBeLessThan(-.55)
  for(let i=0;i<fps*.3;i++)g.tick(1/fps)
  expect(g.lastContact?.shot).toBe('clear')
  expect(g.response).toHaveLength(1)
  const j=setup(hand,-1.14*hand,2.86,2.88,.35)
  j.jump()
  for(let i=0;i<fps/10;i++)j.tick(1/fps)
  expect(j.player.x*hand).toBeLessThan(-.09)
  expect(j.player.z).toBeLessThan(3.62)
  j.input({shot:'smash',id:'cross',lane:0,at:j.time})
  const heading={...j.player}
  j.target.x=2*hand
  for(let i=0;i<fps*.5;i++)j.tick(1/fps)
  expect(j.player.x*hand).toBeLessThan(heading.x*hand)
  expect(j.response).toHaveLength(1)
  expect(j.lastContact?.airborne).toBe(true)
  expect(j.lastContact?.shot).toBe('smash')
  expect(j.lastContact!.at).toBeCloseTo(j.swing!.at,2)
  const s=j.swing!
  const offset=racket({x:0,y:0,z:0},s.shot,0,hand,s.adjustment,s.reach)
  expect(distance(offset,{x:0,y:2.65,z:-.37})).toBeLessThan(1.1)
 }
})
test('explicit movement wins, jump alone cannot hit and feet stay inside the court',()=>{
 const g=setup(1,-1,2.92,3.2,.3)
 g.player.x=2.2
 g.jump(1,-1)
 for(let i=0;i<85;i++)g.tick(1/120)
 expect(g.player.x).toBeGreaterThan(2.2)
 expect(g.player.x).toBeLessThanOrEqual(2.59)
 expect(g.player.z).toBeLessThan(3.3)
 expect(g.player.y).toBe(0)
 expect(g.lastContact).toBeUndefined()
})

test('5 pressed at the first prompt on the second feed plays a low lift, not a substituted high shot',()=>{
 const g=new Drill('defense',roster[0].levels)
 g.settings.pattern='center'
 for(let i=0;i<1800&&!g.lastContact;i++){
  g.tick(1/120)
  if(g.attempts===2&&!g.swing&&g.canReceive)g.input({id:'5',shot:'lift',at:g.time,lane:0})
 }
 expect(g.lastContact?.shot).toBe('lift')
 expect(g.lastContact!.point.y).toBeLessThan(.95)
})

test.each([30,60,120])('mirrored diagonal landing and contact tick are stable at %i Hz',fps=>{
 const ticks:number[]=[]
 for(const hand of [-1,1]){
  const g=setup(hand,-1.14*hand,2.86,2.88,.35)
  g.jump()
  for(let i=0;i<fps/10;i++)g.tick(1/fps)
  g.input({shot:'smash',id:'jump',lane:0,at:g.time})
  for(let i=0;i<fps;i++)g.tick(1/fps)
  expect(g.player.y).toBe(0)
  expect(g.player.x*hand).toBeLessThan(-.7)
  expect(g.response).toHaveLength(1)
  ticks.push(Math.round(g.lastContact!.at*120))
 }
 expect(ticks[1]).toBe(ticks[0])
 // Interception precedes the reference flight sample at .35 s by one physics step.
 expect(ticks[0]).toBe(41)
})

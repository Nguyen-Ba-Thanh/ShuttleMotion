import {expect,test} from 'vitest'
import {Drill,racket} from './drill'
import {distance,Flight,step} from './court'
import {roster} from './profiles'

test.each([30,60,120])('a commanded diagonal step intercepts early and recovers at %i Hz',fps=>{
 for(const hand of [-1,1]){
  const game=new Drill('defense',roster[0].levels,42,hand)
  game.settings.width=1.23
  while(game.time<4.46)game.tick(1/fps)
  const start=game.time
  game.input({id:'s',shot:'drive',at:start,lane:0})
  const swing=game.swing!
  expect(swing.at-start).toBeGreaterThan(.36)
  let moved=0
  while(game.time<6.8){
   const prev=game.player
   game.tick(1/fps)
   expect(distance(game.player,prev)).toBeLessThan(6/fps)
   moved=Math.max(moved,-game.player.x)
  }
  expect(moved).toBeGreaterThan(.55)
  expect(game.player.x).toBeCloseTo(0,3)
  expect(game.returns).toBe(1)
 }
})
test('assisted contact follows the moving target, with no uncommanded or remote returns',()=>{
 for(const [width,press] of [[.9,false],[2.05,true],[1.12,true]] as const){
  const g=new Drill('defense',roster[0].levels)
  g.settings.width=width
  while(g.time<4.58)g.tick(step)
  if(press)g.input({id:'receive',shot:'drive',at:g.time,lane:0})
  while(g.phase==='feed')g.tick(step)
  if(press&&width<2){
   expect(g.phase).toBe('return')
   const s=g.swing!
   expect(distance(g.flight!.p,racket(g.player,s.shot,g.time-s.at,g.hand,s.adjustment,s.reach))).toBeLessThan(.1)
  }else expect(g.phase).toBe('recovery')
 }
})
test('late presses still hit a live shuttle, while reading the hint never commits a swing',()=>{
 for(const hand of [-1,1]){
  const g=new Drill('defense',roster[0].levels,42,hand)
  g.settings.width=.35
  while(g.time<5.1)g.tick(step)
  expect(g.canReceive).toBe(true)
  expect(g.swing).toBeUndefined()
  g.input({id:'late',shot:'drive',at:g.time,lane:0})
  g.tick(.2)
  expect(g.phase).toBe('return')
 }
})
test('a slightly longer jump supports early high interception on ascent',()=>{
 const g=new Drill('defense',roster[0].levels)
 g.jump()
 for(let i=0;i<16;i++)g.tick(step)
 g.phase='feed'
 g.flight=new Flight({x:.65,y:3.34,z:2.12},{x:0,y:0,z:6})
 g.input({id:'air',at:g.time,shot:'smash',lane:0})
 for(let i=0;i<25;i++)g.tick(step)
 expect(g.player.y).toBeCloseTo(.48,2)
 expect(g.phase).toBe('return')
 g.tick(.25);g.tick(.05)
 expect(g.player.y).toBeGreaterThan(0)
 g.tick(.09)
 expect(g.player.y).toBe(0)
})


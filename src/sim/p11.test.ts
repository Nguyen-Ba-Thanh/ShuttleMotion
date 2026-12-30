import {expect,test} from 'vitest'
import {court,Flight,netHeight} from './court'

test('net height at centre and posts governs both singles sides',()=>{
 expect(court.halfWidth*2).toBe(5.18)
 expect(court.halfLength*2).toBe(13.4)
 expect(netHeight(0)).toBe(1.524)
 expect(netHeight(-3.05)).toBeCloseTo(1.55)
 for(const x of [-2.51,0,2.51]){
  const f=new Flight({x,y:1.535,z:.02},{x:0,y:0,z:-8})
  expect(f.advance()).toBe(x===0?undefined:'net')
 }
})

import {outgoing} from './shots'
import {forecast} from './forecast'
test.each(['clear','lift'] as const)('%s reaches rear tramlines on a high arc at all ordinary powers',shot=>{
 for(const gear of [.9,1,1.1])for(const power of [.9,1,1.1])for(const z of [.65,2.7,5.95]){
  const start={x:-1.55,y:shot==='clear'?2.52:.44,z}
  const {path,flight}=outgoing(start,{id:'test',at:0,shot,power,lane:1},2.1,5.6,1.52,gear)
  expect(path.end).toBe('in')
  const peak=Math.max(...path.points.map(p=>p.y))
  expect(peak).toBeGreaterThan(6.25)
  expect(peak).toBeLessThan(7.8)
  expect(-path.points.at(-1)!.z).toBeGreaterThan(6.17)
  expect(-path.points.at(-1)!.z).toBeLessThan(6.57)
  expect(path.points.at(-4)!.y-path.points.at(-3)!.y).toBeGreaterThan(.045)
  expect(forecast(flight)).toEqual(path)
 }
})

import {Drill} from './drill'
import {roster} from './profiles'
test.each([30,60,120])('D cushions low and body-height feeds early and keeps overhead intent at %i Hz',fps=>{
 for(const low of [.42,.94,1.49,1.89,2.52])for(const hand of [-1,1])for(const camera of [true,false]){
  const d=new Drill('practice',roster[0].levels,42,hand)
  d.cameraControl=camera
  d.receive(new Flight({x:hand*.42,y:low,z:2.45},{x:0,y:-.6,z:3.3}),d.target)
  d.input({id:'d',shot:'drop',at:0,lane:0})
  for(let i=0;i<fps&&d.phase==='feed';i++)d.tick(1/fps)
  expect(d.lastContact?.shot).toBe('drop')
  expect(d.lastContact!.at).toBeLessThan(.25)
  if(low<2){
   expect(d.lastContact!.point.y).toBeGreaterThan(low-.32)
   const path=forecast(d.flight!)
   expect(path.end).toBe('in')
   expect(-path.points.at(-1)!.z).toBeLessThan(1.24)
  }else expect(d.lastContact!.point.y).toBeGreaterThan(2.15)
 }
})
test('short touch at a range of approach angles crosses the tape with a small margin',()=>{
 for(const z of [.4,.8,1.6,3.9,5.9])for(const y of [.32,.82,1.39,1.89])for(const power of [.9,1.1]){
  const {path}=outgoing({x:-1,y,z},{shot:'drop',lane:1,id:'d',at:0,power},2,5.6,1.5)
  const i=path.points.findIndex(p=>p.z<=0)
  const a=path.points[i-1],b=path.points[i],t=a.z/(a.z-b.z)
  const margin=a.y+(b.y-a.y)*t-netHeight(a.x+(b.x-a.x)*t)
  expect(margin).toBeGreaterThan(.055)
  expect(margin).toBeLessThan(.23)
  expect(path.end).toBe('in')
  expect(-path.points.at(-1)!.z).toBeLessThan(1.48)
 }
})

test.each([30,60,120])('the first ready cue never invites standing contact far above the rig at %i Hz',fps=>{
 for(const shot of ['smash','clear','drop','lift'] as const)for(const hand of [-1,1]){
  const g=new Drill('defense',roster[0].levels,42,hand)
  g.focus=shot
  Object.assign(g.settings,{depth:false,pattern:'center',pace:.9,limit:1})
  while(!g.readyToHit(0)&&g.time<6)g.tick(1/fps)
  g.input({shot,id:'early',at:g.time,lane:0})
  while(!g.lastContact&&g.time<7)g.tick(1/fps)
  expect(g.lastContact?.shot).toBe(shot)
  expect(g.lastContact!.point.y).toBeLessThan(shot==='lift'?1.05:2.75)
 }
})

test.each([30,60,120])('alternating D trains overhead and short hand blocks with the same key at %i Hz',fps=>{
 for(const camera of [true,false])for(const hand of [1,-1]){
  const g=new Drill('defense',roster[0].levels,42,hand)
  g.focus='drop';g.dropFeed='alternate';g.cameraControl=camera
  Object.assign(g.settings,{depth:false,pattern:'center',pace:.9,limit:6})
  const seen:string[]=[]
  let prior=g.lastContact
  while(g.phase!=='results'&&g.time<52){
   if(!g.swing&&g.readyToHit(0))g.input({id:'d'+seen.length,shot:'drop',at:g.time,lane:0})
   g.tick(1/fps)
   if(g.lastContact&&prior!==g.lastContact){
    prior=g.lastContact
    seen.push(prior.point.y<1.56?'block':'drop')
    if(seen.length%2===0)expect(g.swing?.touch).toBeDefined()
   }
  }
  expect(seen).toEqual(['drop','block','drop','block','drop','block'])
  expect(g.returns).toBe(6)
 }
})

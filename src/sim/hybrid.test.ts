import {test,expect} from 'vitest'
import {distance} from './court'
import {Drill,racket} from './drill'
import {roster} from './profiles'

test.each([30,60,120])('wide early receive at %i Hz needs a command and a near player',fps=>{
 for(const hand of [-1,1])for(const width of [1.54,2.03]){
  const g=new Drill('defense',roster[0].levels,42,hand)
  g.settings.width=width
  while(g.time<4.3)g.tick(1/fps)
  expect(g.canReceive).toBe(width<2)
  g.input({id:'w',at:g.time,shot:'drive',lane:1})
  const s=g.swing!
  if(width<2)expect(Math.abs(s.reach!.x)).toBeGreaterThan(.3)
  while(g.time<6.8)g.tick(1/fps)
  expect(g.returns).toBe(width<2?1:0)
 }
})
test.each([30,60,120])('camera cue covers capture latency at %i Hz',fps=>{
 const g=new Drill('defense',roster[0].levels)
 g.settings.pattern='center'
 while(!g.readyToHit(.12)&&g.time<6)g.tick(1/fps)
 expect(g.canReceive).toBe(true)
 g.input({id:'instant',shot:'drive',lane:1,at:g.time-.09})
 while(g.time<6.8)g.tick(1/fps)
 // The assisted overhead clear now lands behind the former 6.8s cutoff.
 expect(g.lastContact?.at).toBeLessThan(5.1)
 expect(g.lastContact?.shot).toBe('clear')
 while(g.phase==='return'&&g.time<7.35)g.tick(1/fps)
 expect(g.returns).toBe(1)
})
test('jump smash accelerates through impact and finishes across the body',()=>{
 const at=(t:number)=>racket({x:0,y:.55,z:0},'smash',t)
 expect(distance(at(-.05),at(0))).toBeGreaterThan(2*distance(at(-.15),at(-.1)))
 expect(at(.18).x).toBeLessThan(-.38)
})
test('foot planting is not needed to command a high shot on ascent',()=>{
 const g=new Drill('defense',roster[0].levels)
 g.settings.pattern='center'
 while(g.attempts<3)g.tick(1/120)
 for(let i=0;i<110;i++)g.tick(1/120)
 g.jump()
 for(let i=0;i<9;i++)g.tick(1/120)
 expect(g.canReceive).toBe(true)
 g.input({at:g.time,id:'air',shot:'smash',lane:0})
 for(let i=0;i<60;i++)g.tick(1/120)
 expect(g.phase).toBe('return')
})

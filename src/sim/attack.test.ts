import {expect,test} from 'vitest'
import {Flight,solve,step} from './court'
import {Drill} from './drill'
import {roster} from './profiles'
import {forecast} from './forecast'
import {Duel} from './duel'

function incoming(shot:'smash'|'drive',x=0){
 const g=new Drill('practice',roster[0].levels)
 g.humanSingles=g.singles=true
 g.receive(new Flight({x,y:1.6,z:1},{x:0,y:-1.4,z:10}),{x,z:3.65},shot)
 return g
}
test.each([30,60,120])('only an unopposed body smash gets one defensive block at %i Hz',fps=>{
 for(const kind of ['body','wide','drive','manual','off'] as const){
  const g=incoming(kind==='drive'?'drive':'smash',kind==='wide'?.89:.14)
  if(kind==='off')g.assist=false
  if(kind==='manual')g.input({id:'intent',shot:'drive',lane:-.8,at:0})
  for(let n=0;n<fps*.5;n++)g.tick(1/fps)
  if(kind==='body'||kind==='manual'){
   expect(g.response).toHaveLength(1)
   expect(g.struck?.swing.id).toBe(kind==='body'?'reflex':'intent')
  }else expect(g.struck).toBeUndefined()
 }
})
test('a high jump return can be requested at takeoff when the contact is still half a second away',()=>{
 const g=new Drill('defense',roster[0].levels)
 const origin={x:.45,y:3.65,z:-1.5}
 g.receive(new Flight(origin,solve(origin,{x:.45,y:3.02,z:3.28},.54)),{x:0,z:3.65})
 g.jump()
 g.input({id:'early',at:g.time,shot:'smash',lane:0})
 for(let i=0;i<80;i++)g.tick(step)
 expect(g.lastContact?.airborne).toBe(true)
 expect(g.lastContact?.shot).toBe('smash')
})
function hit(shot:'smash'|'drop',power=1,z=3.4){
 const d=new Duel(roster[0].levels,5,-1)
 const g=d.sides[0]
 g.phase='feed'
 g.struck={ball:{x:.85,y:3,z},swing:{shot,power,id:'test',at:0,lane:0}}
 d.command(0,shot,0)
 return g.flight!
}
test('diagonal smash is descending, faster and deeper than the net drop, even with bounded power',()=>{
 const a=hit('smash'),d=hit('drop')
 expect(a.v.y).toBeLessThan(0)
 expect(a.v.y).toBeLessThan(d.v.y)
 expect(Math.abs(a.v.z)).toBeGreaterThan(1.5*Math.abs(d.v.z))
 const attack=forecast(a),soft=forecast(d)
 expect(attack.points.at(-1)!.x).toBeLessThan(-1)
 expect(soft.points.at(-1)!.z).toBeGreaterThan(-1.8)
 expect(attack.points.length).toBeLessThan(soft.points.length)
 expect(forecast(hit('smash',1.1)).points.length).toBeLessThan(forecast(hit('smash',.9)).points.length)
 for(const z of [1.25,3.4,5.85])for(const shot of ['drop','smash'] as const)for(const power of [.89,1,1.12]){
  const f=hit(shot,power,z)
  const p=forecast(f)
  expect(p.end).toBe('in')
  for(let i=1;i<p.points.length;i++){f.advance();expect(f.p).toEqual(p.points[i])}
 }
})

import {test,expect} from 'vitest'
import {Flight,step,solve,distance} from './court'
import {forecast} from './forecast'
import {Drill} from './drill'
import {roster} from './profiles'

test.each([30,60,120])('prediction follows all six unreturned feeds until first floor contact at %i fps',fps=>{
 for(const hand of [-1,1]){
  const game=new Drill('defense',roster[0].levels,42,hand)
  game.settings.limit=6
  let previous:Flight|undefined
  let first=0,count=0
  let points:ReturnType<typeof forecast>['points']=[]
  while(game.phase!=='results'&&game.time<50){
   game.tick(1/fps)
   if(!game.flight)continue
   if(game.flight!==previous){
    previous=game.flight
    first=game.time
    points=forecast(game.flight).points
    expect(distance(points.at(-1)!,{...game.cue,y:0})).toBeGreaterThan(.1)
   }
   const tick=Math.round((game.time-first)/step)
   const next=points[Math.min(points.length-1,tick)]
   expect(distance(next,game.flight.p),'feed '+game.attempts+' tick '+tick).toBeLessThan(1e-8)
   if(game.flight.p.y===0&&tick<points.length-1+120/fps)count++
  }
  expect(count).toBe(6)
 }
})

test('forecast stops at the net or out and never mutates input',()=>{
 const start={x:0,y:1,z:1}
 const f=new Flight(start,{x:0,y:0,z:-5})
 const n=forecast(f)
 expect(n.end).toBe('net')
 expect(n.points.at(-1)?.z).toBeCloseTo(0)
 expect(f.p).toEqual({x:0,y:1,z:1})
 expect(f.v.z).toBe(-5)
 const high={x:0,y:3,z:3}
 const out=new Flight(high,solve(high,{x:0,y:0,z:-8},1.3))
 expect(forecast(out).end).toBe('out')
})

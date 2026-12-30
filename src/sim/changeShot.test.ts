import {expect,test} from 'vitest'
import {Flight,netHeight,solve,step} from './court'
import {outgoing} from './shots'
import {Drill} from './drill'
import {Duel} from './duel'
import {roster} from './profiles'
import {Room} from '../net/room'

test('drops skim the tape, arrive sooner and land short at both speeds and across the court',()=>{
 for(const skill of [undefined,'cut'] as const)for(const power of [.9,1,1.1]){
  for(const [y,z] of [[.65,2.6],[1.45,3.5],[2.5,1.25],[2.5,3.4],[2.5,5.85],[3,3.4]]){
   const {path,flight}=outgoing({x:.4,y,z},{shot:'drop',id:'d',skill,lane:0,at:0,power},0,0,0)
   expect(path.end).toBe('in')
   const i=path.points.findIndex(p=>p.z<=0),a=path.points[i-1],b=path.points[i],t=a.z/(a.z-b.z)
   const margin=a.y+(b.y-a.y)*t-netHeight(a.x+(b.x-a.x)*t)
   const end=path.points.at(-1)!
   expect(margin).toBeGreaterThan(.015)
   expect(margin).toBeLessThan(y<2?.09:.07)
   expect(-end.z).toBeLessThan(y<2?.92:skill?1.25:1.42)
   if(skill)expect(end.x).toBeLessThan(-2)
   if(power===1)expect((path.points.length-1)*step).toBeLessThan(y<2?1.23:z>5?1.25:1.01)
   for(let j=1;j<path.points.length;j++)flight.advance()
   expect(flight.p).toEqual(end)
  }
 }
})

function feed(g:Drill,air=false){
 const from={x:.38,y:3.54,z:-1.45}
 g.receive(new Flight(from,solve(from,{x:.38,y:air?3.02:2.45,z:3.21},.54)),{x:0,z:3.65})
 if(air)g.jump()
}
test.each([30,60,120])('last human key and aim win once, up to contact at %i Hz',fps=>{
 for(const single of [false,true])for(const air of [false,true])for(const delay of [0,.12,.33]){
  const g=single?new Duel(roster[0].levels,5,1).sides[0]:new Drill('practice',roster[0].levels)
  feed(g,air)
  g.input({id:'first',shot:'smash',lane:-1,at:g.time})
  for(let i=0;i<Math.floor(delay*fps);i++)g.tick(1/fps)
  g.input({id:'last',shot:'drop',lane:1,at:g.time})
  g.input({id:'first',shot:'clear',lane:-1,at:g.time})
  expect(g.swing).toMatchObject({id:'last',shot:'drop',lane:1})
  while(g.time<1&&!g.lastContact)g.tick(1/fps)
  expect(g.lastContact?.shot).toBe('drop')
  g.input({id:'too-late',shot:'smash',at:g.time,lane:-1})
  expect(g.swing?.id).toBe('last')
  expect(g.response).toHaveLength(1)
 }
})
test('an explicit replacement drive cannot be changed back to a clear by assistance',()=>{
 const g=new Duel(roster[0].levels).sides[0]
 feed(g)
 g.input({id:'want-clear',shot:'clear',lane:0,at:0})
 g.input({id:'changed',shot:'drive',lane:1,at:0})
 expect(g.swing).toMatchObject({shot:'drive',lane:1,id:'changed'})
})
test('same-frame online corrections use the last key and ignore old rallies',()=>{
 const match=new Duel(roster[0].levels,5,-1)
 const room=new Room(()=>match,()=>{},()=>{},()=>'keyboard')
 room.connect('host',5,'keyboard',{send(){},leave(){}})
 const g=match.sides[1]
 feed(g)
 const packet={kind:'hit',mode:'keyboard',round:0,rally:0,aim:0}
 room.receive({...packet,shot:'clear'})
 room.receive({...packet,shot:'smash'})
 room.receive({...packet,shot:'drop',aim:-1})
 room.receive({...packet,shot:'lift',rally:1})
 room.sync(performance.now(),false)
 expect(g.swing).toMatchObject({shot:'drop',lane:-1})
 room.close()
})
test('camera gestures remain debounced and a CPU cannot replace a committed stroke',()=>{
 for(const g of [new Duel(roster[0].levels).sides[1],new Drill('practice',roster[0].levels)]){
  g.cameraControl=!g.singles
  feed(g)
  g.input({id:'first',shot:'clear',at:0,lane:0})
  g.input({id:'echo',shot:'drop',at:0,lane:-1})
  expect(g.swing?.id).toBe('first')
 }
})

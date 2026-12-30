import {test,expect} from 'vitest'
import {Session} from './session'
import {analyse,type Sample} from './analysis'
import {sampleMotion,customStyle,type Technique} from './technique'

function sample(t:number,k:number):Sample{
 const w=Math.cos(t/290)
 return {ms:t,confidence:.96,scale:.18,pose:{arm:{x:.5,y:w*.1},other:{x:-.5,y:-w*.1},
  elbow:{x:1,y:w*.8},wrist:{x:1+k*Math.sin(t/220),y:w*1.7},balance:{x:-1,y:w*.84}}}
}
const takes=(k=1)=>analyse('clear',0,Array.from({length:19},(_,i)=>sample(40*(i-9),k)))
const make=():Technique=>({name:'Mây cuối sân',key:'Z',kind:'clear',x:-1.6,depth:6.2,loft:82,speed:102,motion:sampleMotion(takes(),0)!})
test('capture retains a phased movement, never a video, and locks grip through the hit',()=>{
 const m=make().motion
 expect(m.length).toBeGreaterThan(8)
 expect(sampleMotion({...takes(),quality:35},0)).toBeUndefined()
 expect(sampleMotion({...takes(),trace:[]},0)).toBeUndefined()
 expect(sampleMotion(takes(),100)).not.toEqual(m)
 expect(customStyle(m,.21)).not.toEqual(customStyle(m,-.21))
 expect(customStyle(m,.21)).not.toEqual(customStyle(sampleMotion(takes(-1),0)!, .21))
 for(const t of [-.49,-.065,0,.065,.46])expect(customStyle(m,t)).toBeUndefined()
 expect(JSON.stringify(m)).not.toMatch(/wrist|landmarks|video|session|capture|face/i)
})
test('only explicit saves in the correct profile bind keys, including editing, deletion and reload',()=>{
 const data=new Map<string,string>()
 const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}
 const s=new Session(store)
 expect(s.saveSkill(make())).toBe(false)
 s.enable(true)
 expect(s.saveSkill(make())).toBe(true)
 expect(s.saveSkill({...make(),name:'Thay'})).toBe(false)
 expect(s.saveSkill({...make(),key:'X'})).toBe(true)
 expect(s.saveSkill({...make(),key:'X'},'Z')).toBe(false)
 expect(s.saveSkill({...make(),key:'C'},'Z')).toBe(true)
 expect(s.byKey('Z')).toBeUndefined()
 const copy=new Session(store)
 expect(copy.byKey('C')?.name).toBe(make().name)
 copy.select(0,'left')
 expect(copy.byKey('C')).toBeUndefined()
 copy.select(1,'right')
 expect(copy.byKey('C')).toBeUndefined()
 copy.select(0,'right')
 copy.deleteSkill('X')
 expect(new Session(store).byKey('X')).toBeUndefined()
 copy.enable(false)
 expect(copy.byKey('C')).toBeUndefined()
 copy.enable(true)
 expect(copy.byKey('C')).toBeDefined()
 copy.erase()
 expect(new Session(store).byKey('C')).toBeUndefined()
 copy.saveSkill(make());copy.eraseAll()
 expect(data.size).toBe(0)
})

import {outgoing} from '../sim/shots'
import {Duel} from '../sim/duel'
import {Drill} from '../sim/drill'
import {roster} from '../sim/profiles'
import {baseOf,kinds,presets,readSkills} from './technique'
import {Flight} from '../sim/court'

test('a created technique uses its own measured arc and placement, even if another variant is equipped',()=>{
 for(const kind of kinds)for(const start of [{x:0,y:.68,z:2.55},{x:2,y:2.51,z:5.71}]){
  const custom={...make(),kind,...presets[kind],x:-2.12,depth:3.08}
  const swing={id:'bind',shot:baseOf(kind),at:0,lane:1,custom}
  const play=(loft:number,speed=100)=>outgoing(start,{...swing,custom:{...custom,loft,speed}},1,6,1.2)
  const high=play(100),flat=play(0)
  expect(high.path.end).toBe('in')
  expect(flat.path.end).toBe('in')
  expect(high.path.points.length).toBeGreaterThan(flat.path.points.length+25)
  expect(play(60,80).path.points.length).toBeGreaterThan(play(60,120).path.points.length)
  for(const a of [flat,high]){
   const end=a.path.points.at(-1)!
   expect(end.x).toBeCloseTo(-2.12,1)
   expect(end.z).toBeCloseTo(-3.08,1)
   for(let i=1;i<a.path.points.length;i++)a.flight.advance()
   expect(a.flight.p).toEqual(end)
  }
 }
})
test('custom commands remain local and do not turn into a different shot on assistance',()=>{
 for(const level of [0,-1]){
  const d=new Duel(roster[0].levels,5,level)
  const g=d.sides[0]
  g.receive(new Flight({x:g.player.x+.36,y:.93,z:2.43},{x:0,y:-.5,z:3}),g.target)
  const custom={...make(),kind:'block' as const}
  d.command(0,'drop',0,0,0,1,undefined,custom)
  expect(g.swing?.custom).toEqual(level===0?custom:undefined)
  expect(g.swing?.shot).toBe('drop')
  expect(g.swing?.touch).toBeDefined()
 }
 const game=new Drill('practice',roster[0].levels)
 game.receive(new Flight({x:.36,y:.55,z:2.5},{x:0,y:-1,z:3}),game.target)
 game.input({shot:'clear',custom:make(),lane:0,id:'hi',at:0})
 game.tick(.20)
 expect(game.swing?.shot).toBe('clear')
 expect(game.lastContact).toBeUndefined()
})
test('rejects broken controls, nonsensical placement, unsafe keys and unsupported profiles',()=>{
 const saved=make()
 for(const change of [{name:'<div>'},{key:'A'},{speed:170},{depth:8},{kind:'serve'},{motion:[[0,0]]},{x:null}]){
  expect(readSkills(JSON.stringify([{...saved,...change}]))).toEqual([])
 }
 expect(readSkills(JSON.stringify([saved,saved])).length).toBe(1)
})

test('the studio test reports observed height, time and landing only for completed valid hits',()=>{
 const lesson=make()
 const g=new Drill('defense',roster[0].levels)
 g.focus='clear';g.lesson=lesson
 Object.assign(g.settings,{depth:false,pattern:'center',pace:.9,limit:2})
 const points:number[]=[]
 while(g.time<18&&g.phase!=='results'){
  if(g.attempts===1&&!g.swing&&g.readyToHit(0))
   g.input({id:'first',custom:lesson,shot:'clear',lane:0,at:g.time})
  g.tick(1/120)
  if(g.phase==='return'&&g.flight)points.push(g.flight.p.y)
 }
 expect(g.attempts).toBe(2)
 expect(g.returns).toBe(1)
 expect(g.trials).toHaveLength(1)
 expect(g.trials[0].peak).toBeCloseTo(Math.max(...points),5)
 expect(g.trials[0].duration).toBeCloseTo(points.length/120,5)
 expect(g.trials[0].depth).toBeCloseTo(lesson.depth,1)
 expect(g.trials[0].x).toBeCloseTo(lesson.x,1)
})

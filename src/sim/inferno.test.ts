import {test,expect} from 'vitest'
import {Duel,bots} from './duel'
import {roster} from './profiles'
import {step} from './court'
import {forecast} from './forecast'

const start=(level:number,seed=42)=>new Duel(roster[0].levels,5,level,seed)
test('Địa ngục moves sooner than Hard and takes a high serve in the air',()=>{
 expect(bots[3]?.name).toBe('Địa ngục')
 const botsAtStart=[2,3].map(level=>{
  const d=start(level)
  d.command(0,'serve',-1)
  const cpu=d.sides[1]
  const x=cpu.player.x
  for(let i=0;i<24;i++)d.tick(step)
  const moved=Math.abs(cpu.player.x-x)
  for(let i=0;i<210&&d.rally===1;i++)d.tick(step)
  return {moved,hit:cpu.lastContact}
 })
 const [hard,hell]=botsAtStart
 expect(hell.moved).toBeGreaterThan(hard.moved)
 expect(hell.hit?.at).toBeLessThan(hard.hit!.at)
 expect(hell.hit?.airborne).toBe(true)
 expect(hell.hit?.shot).toBe('smash')
})
test('punishes an exposed flank and stays inside singles lines',()=>{
 for(const flank of [-1,1]){
  const d=start(3)
  d.command(0,'serve',0)
  d.sides[0].target={x:flank*2.3,z:3.4}
  for(let n=0;n<220&&d.rally===1;n++)d.tick(step)
  expect(d.rally).toBe(2)
  const path=forecast(d.sides[0].flight!)
  expect(path.end).toBe('in')
  expect(path.points.at(-1)!.x*flank).toBeLessThan(-1.85)
 }
})

test('Địa ngục cuts short against a retreat and recovers forward',()=>{
 const d=start(3)
 d.command(0,'serve',0)
 d.sides[0].target={x:1,z:5.7}
 for(let i=0;i<250&&d.rally===1;i++)d.tick(step)
 expect(d.sides[1].lastContact?.shot).toBe('drop')
 expect(d.sides[1].target.z).toBeLessThan(3)
 const landing=forecast(d.sides[0].flight!)
 expect(landing.end).toBe('in')
 expect(landing.points.at(-1)!.z).toBeLessThan(1.4)
})

test('both service lengths stay in the diagonal box after changing parity',()=>{
 const lengths=new Set<string>()
 for(let seed=1;seed<=8;seed++){
  const d=start(3,seed*1151)
  d.command(0,'serve',0)
  for(let n=0;n<1500;n++){
   d.tick(step)
   const g=d.sides[1]
   if(g.lastContact?.shot!=='serve'||Math.abs(g.time-g.lastContact.at)>step*1.5)continue
   const path=forecast(g.flight!)
   const p=path.points.at(-1)!
   expect(path.end).toBe('in')
   expect(p.x*Math.sign(g.player.x)).toBeLessThan(0)
   expect(p.z).toBeLessThan(-1.98)
   lengths.add(p.z < -4?'long':'short')
   if(d.score[1]===2)break
  }
 }
 expect(lengths.size).toBe(2)
})

test('same counter timing at 30, 60 and 120 Hz, including after a pause',()=>{
 const contacts=[30,60,120].map(hz=>{
  const d=start(3)
  d.command(0,'serve',.4)
  for(let i=0;i<hz/2;i++)d.tick(1/hz)
  const cpu=d.sides[1],time=cpu.time
  d.sides[0].pause(true)
  d.tick(.2)
  expect(cpu.time).toBe(time)
  d.sides[0].pause(false)
  for(let i=0;i<hz*2&&d.rally===1;i++)d.tick(1/hz)
  expect(d.rally).toBe(2)
  return cpu.lastContact
 })
 expect(contacts[0]).toEqual(contacts[1])
 expect(contacts[0]).toEqual(contacts[2])
})

test('wins more first-to-five matches than Hard against the same moving receiver',()=>{
 function wins(level:number){
  let count=0
  for(let i=1;i<=12;i++){
   const d=start(level,i*1151),home=d.sides[0]
   const shots=['smash','drive','drop','clear'] as const
   let turn=0
   for(let n=0;n<60*135&&d.winner<0;n++){
    if(home.phase==='ready'&&d.server===0)d.command(0,'serve',.8)
    if(home.phase==='feed'){
     home.target={...home.cue}
     if(home.readyToHit(0)){
      const shot=shots[turn++%shots.length]
      d.command(0,shot,turn%2?1:-1)
     }
    }
    d.tick(1/60)
   }
   expect(d.winner).not.toBe(-1)
   if(d.winner===1)count++
  }
  return count
 }
 expect(wins(3)-wins(2)).toBeGreaterThanOrEqual(6)
},20000)

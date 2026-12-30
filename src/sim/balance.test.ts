import {test,expect} from 'vitest'
import {Duel} from './duel'
import {roster} from './profiles'
import {forecast} from './forecast'

test('repeated cross court plays produce reachable rallies and legal serves',()=>{
 const data=[]
 for(let bot=0;bot<3;bot++){
  let home=0,away=0,shots=0,distance=0,net=0,best=0,seconds=0
  for(let seed=42;seed<46;seed++){
   const d=new Duel(roster[0].levels,5,bot,seed)
   const me=d.sides[0]
   let at=0
   for(let i=0;i<30*55&&d.winner<0;i++){
    if(me.phase==='ready'&&d.server===0)d.command(0,'serve',0)
    if(me.phase==='feed'){
     if(i>at+8)me.target={...me.cue}
     if(i>at+14&&me.readyToHit(.09))d.command(0,d.rally%4?'drive':'drop',d.rally%4===0?-.95:.95,.09)
    }else at=i
    const count=d.rally
    d.tick(1/30)
    if(d.rally!==count&&me.phase==='feed'){
     const p=forecast(me.flight!)
     if(d.rally>1){
      distance+=Math.abs(p.points.at(-1)!.x)
      if(p.end==='net')net++
      shots++
     }else expect(p.end).toBe('in')
    }
   }
   best=Math.max(best,d.best)
   seconds+=me.time
   home+=d.score[0];away+=d.score[1]
  }
  expect(shots).toBeGreaterThan(0)
  data.push({bot,home,away,shots,distance:distance/shots,net,best,seconds})
 }
 expect(data.every(b=>b.best>=4&&b.best<48&&b.home+b.away>0)).toBe(true)
 expect(data[1].distance).toBeGreaterThan(data[0].distance)
 expect(data[2].distance).toBeGreaterThan(data[1].distance)
 expect(data[2].home).toBeLessThan(data[0].home)
})


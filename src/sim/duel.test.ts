import {expect,test} from 'vitest'
import {Duel,legalLanding,serveSide} from './duel'
import {roster} from './profiles'
import {forecast} from './forecast'

test('singles lines count, wrong service box and doubles alley do not',()=>{
 expect([0,1,2,3].map(serveSide)).toEqual([1,-1,1,-1])
 expect(legalLanding({x:-2.59,z:-6.7},1)).toBe(true)
 expect(legalLanding({x:2.6,z:-3})).toBe(false)
 expect(legalLanding({x:1,z:-2},1)).toBe(false)
 expect(legalLanding({x:1,z:-1.97},-1)).toBe(false)
 expect(legalLanding({x:0,z:-1.98},-1)).toBe(true)
})
function match(target=5,ai=1){
 return new Duel(roster[0].levels,target,ai,42)
}
test.each([5,10,15])('first to %i, point winner serves on their correct side',target=>{
 const d=match(target,-1)
 for(let i=0;i<target;i++){
  for(let n=0;n<300&&d.sides[d.server].phase!=='ready';n++)d.tick(1/60)
  expect(d.sides[0].player.x*serveSide(i)).toBeGreaterThan(0)
  expect(d.sides[1].player.x*serveSide(i)).toBeGreaterThan(0)
  d.command(0,'drive',1)
  const f=d.sides[0].flight!
  expect(f.p.y).toBeLessThan(1.15)
  expect(legalLanding(forecast(f).points.at(-1)!,serveSide(i))).toBe(true)
  for(let n=0;n<280&&d.score[0]===i;n++)d.tick(1/60)
  expect(d.score).toEqual([i+1,0])
 }
 expect(d.winner).toBe(0)
})
test.each([30,60,120])('rallies with a moving opponent at %i Hz',fps=>{
 const d=match(5,2)
 d.command(0,'serve',0)
 let longest=0
 for(let n=0;n<fps*45&&d.winner<0;n++){
  const home=d.sides[0]
  if(home.phase==='ready'&&d.server===0)d.command(0,'serve',0)
  if(home.phase==='feed'){
   home.target={...home.cue}
   if(home.readyToHit(0))d.command(0,'drive',.45)
  }
  d.tick(1/fps);longest=Math.max(longest,d.rally)
 }
 expect(longest).toBeGreaterThanOrEqual(4)
 expect(d.best).toBeGreaterThanOrEqual(4)
})


test('loser does not serve, odd server moves left, a held pause cannot double a point',()=>{
 const d=match(5,-1)
 d.command(1,'serve',0)
 expect(d.rally).toBe(0)
 d.command(0,'serve',0)
 const guest=d.sides[1]
 for(let n=0;n<180&&d.rally===1;n++){
  guest.target={...guest.cue}
  if(guest.readyToHit(0))d.command(1,'drive',-.8)
  d.tick(1/60)
 }
 expect(d.rally).toBe(2)
 d.sides[0].pause(true)
 const before=d.sides[0].flight!.p
 for(let n=0;n<100;n++)d.tick(.1)
 expect(d.sides[0].flight!.p).toEqual(before)
 d.sides[0].pause(false)
 for(let n=0;n<280;n++)d.tick(1/60)
 expect(d.score).toEqual([0,1])
 expect(d.server).toBe(1)
 expect(guest.player.x).toBeLessThan(0)
 d.command(1,'serve',.2)
 const p=forecast(guest.flight!).points.at(-1)!
 expect(p.x).toBeGreaterThan(0)
 expect(legalLanding(p,-1)).toBe(true)
})

test('badly tilted return leaving singles court gives the opponent the point',()=>{
 const d=match(5,-1)
 d.command(0,'serve',0)
 for(let n=0;n<350;n++){
  const g=d.sides[1]
  if(g.readyToHit(.05))d.command(1,'drive',1.19)
  d.tick(1/60)
  if(d.score[0])break
 }
 expect(d.score[0]).toBe(1)
 expect(d.reason).toBe('Ngoài sân')
})


test.each([30,60,120])('early grounded receiver can meet one serve at %i fps',fps=>{
 const d=match(5,-1)
 d.command(0,'serve',0)
 const g=d.sides[1]
 g.target={...g.cue}
 for(let i=0;i<Math.round(fps*.2);i++)d.tick(1/fps)
 d.command(1,'drive',.4,.07)
 for(let i=0;i<fps*1.5;i++)d.tick(1/fps)
 expect(d.rally).toBe(2)
 expect(g.returns).toBe(1)
})

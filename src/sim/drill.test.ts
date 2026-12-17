import { expect, test } from 'vitest'
import { Drill } from './drill'
import { roster } from './profiles'
import { Flight, solve } from './court'
test('seed and fixed steps reproduce a complete defense set at different render rates',()=>{
  const run=(dt:number)=>{
    const drill=new Drill('defense',roster[0].levels,22)
    while(drill.phase!=='results' && drill.time<180) drill.tick(dt)
    expect(drill.attempts).toBe(20)
    expect(drill.phase).toBe('results')
    return [drill.returns,drill.misses,drill.player]
  }
  expect(run(1/60)).toEqual(run(1/20))
})
test('a legal trajectory clears the net and lands near target',()=>{
  const from={x:0,y:2.6,z:3.3}
  const flight=new Flight(from,solve(from,{x:1,y:0,z:-4},1.5))
  for(let i=0;i<240;i++){
    const end=flight.advance()
    if(end){
      expect(end).toBe('in')
      expect(flight.p.z).toBeCloseTo(-4,0)
      return
    }
  }
  throw Error('no landing')
})
test('reach rejects center camping and accepts a timed moving block',()=>{
  const run=(move:boolean)=>{
    const game=new Drill('defense',roster[0].levels)
    let sent=false
    while(game.phase!=='recovery'&&game.time<15){
      game.tick(1/120)
      if(move&&game.phase==='ready')game.target={...game.cue}
      if(game.phase==='feed'&&game.flight&&game.flight.p.z>game.cue.z-.46&&!sent){
        sent=true
        game.input({id:'first',at:game.time,shot:'drive',lane:0})
      }
    }
    return game
  }
  expect(run(false).returns).toBe(0)
  expect(run(true).returns).toBe(1)
})
test('a low feed hits grounded and passes beneath the racket near jump apex',()=>{
  const run=(jump:boolean)=>{
    const game=new Drill('defense',{speed:3,jump:5,power:3,recovery:3})
    if(jump)game.jump()
    game.tick(.24);game.tick(.12)
    game.phase='feed';game.attempts=1
    game.flight=new Flight({x:.4,y:.69,z:3.1},{x:0,y:0,z:6})
    game.input({id:'low',at:game.time+.025,shot:'lift',lane:0})
    for(let i=0;i<8;i++)game.tick(1/120)
    return game.phase
  }
  expect(run(false)).toBe('return')
  expect(run(true)).toBe('feed')
})
test('stats alter virtual movement, jump apex and outgoing shot speed',()=>{
  const low={speed:1,jump:1,power:1,recovery:1}
  const high={speed:5,jump:5,power:5,recovery:5}
  const games=[new Drill('serve',low),new Drill('serve',high)]
  for(const game of games){
    game.target={x:2.55,z:3.65};game.jump();game.tick(.17)
  }
  expect(games[1].player.x).toBeGreaterThanOrEqual(games[0].player.x)
  expect(games[1].player.y).toBeGreaterThan(games[0].player.y+.1)
  for(const game of games){
    for(let i=0;i<13;i++)game.tick(.25)
    game.input({id:'serve',at:game.time,shot:'serve',lane:0})
  }
  expect(Math.abs(games[1].flight!.v.z)).toBeGreaterThan(Math.abs(games[0].flight!.v.z))
})
test('pause freezes simulation and a single accepted serve cuts to rear view',()=>{
  const game=new Drill('serve',roster[0].levels)
  game.pause(true)
  game.tick(.2)
  expect(game.time).toBe(0)
  game.pause(false)
  for(let i=0;i<15;i++)game.tick(.25)
  expect(game.firstPerson).toBe(true)
  const serve={id:'once',at:game.time,shot:'serve' as const,lane:0}
  game.input(serve)
  game.input(serve)
  expect(game.firstPerson).toBe(false)
  expect(game.attempts).toBe(1)
})

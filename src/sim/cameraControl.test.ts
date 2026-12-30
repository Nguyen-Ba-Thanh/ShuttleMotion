import {test,expect} from 'vitest'
import {Drill} from './drill'
import {roster} from './profiles'

function practice(){
 const g=new Drill('practice',roster[0].levels,42,1,{width:1.57,depth:false,limit:20,pattern:'alternating',pace:1.14,lead:.7,rest:1})
 g.cameraControl=true
 g.minimumApproach=.16
 return g
}
test.each([30,60,120])('one short camera step and swing can receive center then side at %i Hz',fps=>{
 const g=practice()
 g.target.x=1.57
 for(let i=0;i<fps*.38;i++)g.tick(1/fps)
 expect(g.player.x).toBeGreaterThan(1.28)
 g.target.x=0
 for(let n=0;n<3;n++){
  while(g.attempts<=n&&g.time<16)g.tick(1/fps)
  g.target.x=g.cue.x*.76
  while(!g.readyToHit(.12)&&g.time<16)g.tick(1/fps)
  expect(g.time).toBeLessThan(16)
  const swing={id:'stroke'+n,at:g.time-.1,shot:'drive' as const,lane:0}
  g.input(swing)
  g.input(swing)
  while(g.phase==='feed'||g.phase==='return')g.tick(1/fps)
  expect(g.returns).toBe(n+1)
  g.target.x=0
 }
})
test('practice cannot return without a command',()=>{
 const g=practice()
 while(g.attempts<3)g.tick(1/30)
 expect(g.returns).toBe(0)
})

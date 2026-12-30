import { expect, test } from 'vitest'
import { impactCue } from './smash'
import { Drill } from '../sim/drill'
import { roster } from '../sim/profiles'

test('a jump or a command alone cannot trigger a smash effect',()=>{
 const g=new Drill('defense',roster[0].levels)
 g.settings.pattern='center'
 while(g.attempts<3)g.tick(1/120)
 for(let i=0;i<110;i++)g.tick(1/120)
 g.jump()
 for(let i=0;i<9;i++)g.tick(1/120)
 g.input({at:g.time,id:'air',shot:'smash',lane:0})
 expect(g.lastContact).toBeUndefined()
 for(let i=0;!g.lastContact&&i<60;i++)g.tick(1/120)
 expect(g.lastContact?.shot).toBe('smash')
 const point={...g.lastContact!.point}
 expect(point.y).toBeGreaterThan(2)
 g.tick(.04)
 expect(g.lastContact!.point).toEqual(point)
 expect(g.flight!.p.z).toBeLessThan(point.z)
 expect(impactCue(g,1,false).rate).toBeLessThan(1)
 expect(impactCue(g,.45,false).zoom).toBeLessThan(impactCue(g,1,false).zoom)
 for(const cue of [impactCue(g,0,false),impactCue(g,1,true)]){
  expect(cue).toMatchObject({rate:1,zoom:1,shake:0,burst:0})
 }
 g.tick(.25)
 expect(impactCue(g,1,false)).toMatchObject({rate:1,zoom:1,shake:0,burst:0})
})
test('serving never triggers a smash',()=>{
 const g=new Drill('serve',roster[0].levels)
 while(g.phase!=='ready')g.tick(.1)
 g.input({at:g.time,id:'serve',shot:'serve',lane:0})
 expect(g.lastContact?.shot).toBe('serve')
 expect(impactCue(g,1,false)).toMatchObject({rate:1,zoom:1,shake:0,burst:0})
})

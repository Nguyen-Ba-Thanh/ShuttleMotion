import {expect,test} from 'vitest'
import {CourtSetup} from './setup'

test.each([false,true])('six ordered steps calibrate the entire court for rear=%s',rear=>{
 const setup=new CourtSetup()
 let at=0
 const stay=(x:number,y:number,up=false,swing=0)=>{
  for(let i=0;i<8;i++)setup.sample(at+=55,{x,y},rear,up,swing)
 }
 const sign=rear?-1:1
 stay(0,.52)
 stay(-.4,.52)
 stay(.45,.52)
 expect(setup.step).toBe(3)
 stay(0,.52-.19*sign)
 expect(setup.step).toBe(3)
 stay(0,.52+.16*sign)
 stay(0,.52-.16*sign)
 expect(setup.ready).toBe(false)
 stay(0,.52,true)
 stay(0,.52,false,-1)
 expect(setup.ready).toBe(false)
 stay(0,.52,false,1)
 expect(setup.ready).toBe(true)
 expect(setup.map({x:0,y:.52+.16*sign},1).z).toBeLessThan(2)
 expect(setup.map({x:.45,y:.52-.16*sign},1).z).toBeGreaterThan(5.3)
 expect(setup.map({x:-.4,y:.52},1).x).toBeLessThan(-2)
 expect(setup.map({x:.01,y:.525},1)).toEqual({x:0,z:3.65})
})
test('transient exits and delayed frames never finish a step',()=>{
 const s=new CourtSetup()
 for(const t of [0,500,1000])s.sample(t,{x:0,y:.5},false,false,0)
 s.interrupt()
 s.sample(1210,{x:0,y:.5},false,false,0)
 expect(s.step).toBe(0)
})


test.each([false,true])('measured rectangle maps metres equally, independent of calibration strides, rear=%s',rear=>{
 const setup=new CourtSetup()
 let t=0
 const sign=rear?-1:1
 for(const [x,y,stroke] of [[0,0,0],[-.4,0,0],[.5,0,0],[0,.18,0],[0,-.15,0],[0,0,0],[0,0,-1],[0,0,1]]){
  for(let i=0;i<8;i++)setup.sample(t+=55,{x,y:.5+y*sign},rear,true,stroke)
 }
 expect(setup.ready).toBe(true)
 for(const gain of [1,2]){
  const p=setup.map({x:.25,y:.5+.125*sign},gain,{width:4,length:4})
  expect(p.x).toBeCloseTo(.5*gain)
  expect(p.z).toBeCloseTo(3.65-.5*gain)
 }
})

import {expect,it} from 'vitest'
import {Take} from './take'
import type {PoseFrame} from '../vision/types'

function f(ms:number,x=.31,show=true):PoseFrame{
 const l=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.96}))
 l[11].x=.6;l[12].x=.4;l[14].x=.35;l[14].y=.48;l[16].x=x;l[16].visibility=show?.94:.3
 return {handedness:'right',seq:ms,captureMs:ms,landmarks:l,width:100,height:100}
}
it('rehearsal arms only after a visible hold and reviews exactly one swing without a shuttle',()=>{
 const take=new Take('drive')
 for(let i=0;i<18;i++)take.push(f(i*40))
 expect(take.state).toBe('ready')
 for(let i=18;i<25;i++)take.push(f(i*40,.31+.025*(i-18)))
 for(let i=25;i<42;i++)take.push(f(i*40,.46))
 expect(take.result?.issue).toBe('clean')
 const result=take.result
 for(let i=42;i<80;i++)take.push(f(i*40,.54))
 expect(take.result).toBe(result)
})
it('ends an armed swing across a camera stall with a signal warning, never a technique grade',()=>{
 const take=new Take('serve')
 for(let i=0;i<18;i++)take.push(f(i*40))
 expect(take.state).toBe('ready')
 for(let t=980;t<1450;t+=40)take.push(f(t,.46))
 expect(take.result?.issue).toBe('gap')
 expect(take.result?.metrics).toBeUndefined()
})
it('cannot mistake holding still, occlusion, or drift for a completed stroke',()=>{
 const take=new Take('smash')
 for(let i=0;i<80;i++)take.push(f(i*40,.3+i*.0005,i<39||i>70))
 expect(take.result).toBeUndefined()
 expect(take.state).toBe('hold')
})

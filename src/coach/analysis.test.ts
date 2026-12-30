import {describe, expect, it} from 'vitest'
import type {PoseFrame} from '../vision/types'
import {analyse,observe} from './analysis'

export function sample(ms:number,left=false,raise=1):PoseFrame{
 const a=Math.max(0,1-Math.abs(ms)/420)
 const points=Array.from({length:33},()=>({x:.5,y:.55,z:0,visibility:.96}))
 function place(id:number,x:number,y:number){points[left?(id%2?id+1:id-1):id]={x:.5+(left?1:-1)*.12*x,y:.48-.16*y,z:0,visibility:.94}}
 place(12,.5,0);place(11,-.5,0)
 place(24,.42,-1.42);place(23,-.42,-1.42)
 place(14,1.08,.04+.59*a*raise);place(16,1.48-.66*a,.05+1.42*a*raise)
 place(13,-.95,-.04);place(15,-1.14,.44-.64*a)
 return {seq:ms+400,captureMs:ms+400,width:800,height:600,landmarks:points,handedness:left?'left':'right'}
}
export const frames=(left=false,raise=1)=>Array.from({length:21},(_,i)=>observe(sample(i*40-400,left,raise)))
describe('on-device stroke review',()=>{
 it.each([15,24,30,60,120])('retains cues across different capture rates at %i Hz',fps=>{
  const stream=Array.from({length:fps},(_,i)=>observe(sample(-500+i*1000/fps)))
  expect(analyse('smash',400,stream).issue).toBe('clean')
  expect(analyse('lift',400,stream).issue).toBe('clean')
  expect(analyse('drive',400,stream).issue).toBe('clean')
  expect(analyse('serve',400,stream).issue).toBe('serve')
 })
 it('compares prep and finish, distinguishes restricted movement from an occlusion',()=>{
  const staticPose=frames().map(f=>({...f,pose:frames()[7].pose}))
  expect(analyse('drive',400,staticPose).issue).toBe('still')
  const noFree=frames().map(f=>({...f,pose:{...f.pose!,balance:undefined}}))
  expect(analyse('serve',400,noFree).metrics).toBeUndefined()
  expect(analyse('clear',400,noFree).issue).toBe('clean')
  const bent=frames().map(f=>({...f,pose:{...f.pose!,elbow:{x:.7,y:-.55}}}))
  expect(analyse('drop',400,bent).issue).toBe('elbow')
  const flat=frames().map(f=>({...f,pose:{...f.pose!,wrist:{x:f.pose!.wrist.x,y:0}}}))
  expect(analyse('lift',400,flat).issue).toBe('lift')
  const wide=frames().map(f=>({...f,pose:{...f.pose!,wrist:{x:f.pose!.wrist.x*3,y:f.pose!.wrist.y}}}))
  expect(analyse('drive',400,wide).issue).toBe('drive')
 })
 it('does not accept non-finite, missing, duplicated or jump-cut observations',()=>{
  expect(observe({...sample(0),landmarks:[]}).pose).toBeUndefined()
  expect(observe({...sample(0),width:NaN}).pose).toBeUndefined()
  expect(analyse('drive',400,frames().reverse()).issue).toBe('gap')
  expect(analyse('smash',400,frames().map(f=>f.ms===400?{...f,scale:2}:f)).issue).toBe('angle')
 })
 it('finds high preparation and a low wrist on both camera hands',()=>{
  const right=analyse('clear',400,frames())
  const left=analyse('clear',400,frames(true))
  expect(right.issue).toBe('clean')
  expect(left.metrics?.height).toBeCloseTo(right.metrics!.height)
  expect(analyse('smash',400,frames(false,.12)).issue).toBe('low')
 })
 it('explains why a sample is ungradable without suggesting incorrect technique',()=>{
  const make=(factor:number,quality:number)=>frames().map(({ms})=>{
   const f=sample(ms-400)
   return observe({...f,landmarks:f.landmarks.map((p,i)=>({...p,x:.5+factor*(p.x-.5),y:.5+factor*(p.y-.5),visibility:i===16?quality:p.visibility}))})
  })
  expect(analyse('clear',400,make(.12,1)).issue).toBe('small')
  expect(analyse('clear',400,make(1,.22)).issue).toBe('hidden')
 })
 it('does not infer a low wrist from gaps or bad tracking around a swing',()=>{
  const missing=frames().filter(f=>Math.abs(f.ms-400)>100)
  expect(analyse('drop',400,missing).metrics).toBeUndefined()
  const frame=sample(0)
  const points=frame.landmarks.map((p,i)=>i===16?{...p,visibility:.07}:p)
  expect(observe({...frame,landmarks:points}).pose).toBeUndefined()
 })
})

import {test,expect} from 'vitest'
import {CameraPlay} from './cameraPlay'
import type {Hand} from '../vision/types'

function stroke(travel:number,handedness:Hand='right',duplicate=false,preset?:'clear'){
 const driver=new CameraPlay()
 const events=[]
 for(const t of [0,100]){
  const landmarks=Array.from({length:33},()=>({x:.5,y:.4,z:0,visibility:1}))
  landmarks[11].x=.6;landmarks[12].x=.4
  const wrist=landmarks[handedness==='right'?16:15]
  wrist.y=t?.32:.25
  const tip={x:.5,y:.1+(t?travel:0),confidence:.9}
  const shaft={...wrist,confidence:.9}
  const racket={...shaft,w:.1,h:.3,points:{tip,butt:shaft,throat:shaft},observedAt:duplicate?0:t}
  events.push(...driver.update({seq:t,captureMs:t,width:480,height:480,handedness,landmarks,racket},
    {lowImpact:false,equipment:true,serving:false,preset,incoming:{z:5,high:true,jumping:false}}))
 }
 expect(events).toHaveLength(1)
 return events[0]
}
test.each(['right','left'] as const)('tip speed varies shot and pace at the same wrist speed, %s',hand=>{
 const soft=stroke(.035,hand),fast=stroke(.24,hand)
 expect(soft.kind).toBe('drop')
 expect(fast.kind).toBe('smash')
 expect(fast.racketSpeed).toBeCloseTo(12)
 expect(fast.power).toBeGreaterThan(soft.power!)
 expect(fast.power).toBeLessThanOrEqual(1.1)
 expect(soft.power).toBeGreaterThanOrEqual(.9)
 expect(stroke(.24,hand,false,'clear').kind).toBe('clear')
})
test('a held or implausibly fast tip falls back to the wrist',()=>{
 for(const e of [stroke(.24,'right',true),stroke(.68)]){
  expect(e.racketSpeed).toBeUndefined()
  expect(e.kind).toBe('clear')
 }
})

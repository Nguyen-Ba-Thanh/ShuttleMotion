import {describe,expect,it} from 'vitest'
import type {Hand,PoseFrame} from '../vision/types'
import {overhead} from './cameraPlay'
import {ServiceGesture} from './service'

function pose(hand:Hand,t:number,x=.42,visible=true):PoseFrame{
 const landmarks=Array.from({length:33},()=>({x:.5,y:.36,z:0,visibility:1}))
 landmarks[11].x=.6;landmarks[12].x=.4
 const i=hand==='right'?16:15
 landmarks[i]={x:hand==='right'?x:1-x,y:.49,z:0,visibility:1}
 landmarks[31-i]={x:hand==='right'?.57:.43,y:.48,z:0,visibility:visible?1:0}
 return {seq:t,captureMs:t,landmarks,width:960,height:540,handedness:hand}
}
describe('serve from raised hands',()=>{
 for(const h of ['left','right'] as const){
  it(h+' holds before closing toward the shuttle, then locks until next service',()=>{
   const s=new ServiceGesture()
   for(const t of [20,75,120,180])expect(s.read(pose(h,t))).toBe(false)
   expect(s.phase).toBe('strike')
   expect(s.read(pose(h,228,.355))).toBe(false)
   expect(s.read(pose(h,264,.54))).toBe(true)
   expect(s.read(pose(h,300,.55))).toBe(false)
  })
  it(h+' cannot serve with a missing hand or stale pose',()=>{
   const s=new ServiceGesture()
   for(const t of [20,75,120,180])s.read(pose(h,t))
   expect(s.read(pose(h,200,.54,false))).toBe(false)
   expect(s.read(pose(h,225,.54))).toBe(false)
   expect(s.read(pose(h,800,.52))).toBe(false)
  })
 }
})
it('uses depth only for ambiguous overhead swings, preserving brushes and decisive hits',()=>{
 const deep={z:5.35,high:true,jumping:false}
 expect(overhead(.08,.29,3.6,deep)).toBe('clear')
 expect(overhead(.08,.29,3.6,{...deep,z:3.6})).toBe('smash')
 expect(overhead(.08,.21,5.6,deep)).toBe('smash')
 expect(overhead(.08,.21,3,{...deep,jumping:true})).toBe('smash')
 expect(overhead(.52,.23,3.4,{...deep,z:3.6})).toBe('drop')
})

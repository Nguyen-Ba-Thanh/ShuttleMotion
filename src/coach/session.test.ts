import {describe,it,expect} from 'vitest'
import {Session} from './session'
import type {PoseFrame} from '../vision/types'
function frame(t:number):PoseFrame{
 const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.95}))
 p[11].x=.6;p[12].x=.4;p[14].x=.32;p[14].y=.44
 p[16].x=.34;p[16].y=.24+Math.abs(t-400)*.00065
 return {width:600,height:600,captureMs:t,seq:t,landmarks:p,handedness:'right'}
}
const swing={id:'a',at:1,lane:0,shot:'clear'} as const
describe('session',()=>{
 it('ties each motion to a unique player command and a subsequent legal return',()=>{
  const s=new Session()
  s.enable(true)
  for(let i=0;i<=400;i+=40)s.push(frame(i))
  s.bind(swing,'clear',400)
  for(let i=440;i<=960;i+=40)s.push(frame(i))
  expect(s.profile.clear.hits).toBe(0)
  s.finish(swing,true)
  s.finish(swing,true)
  expect(s.profile.clear.styles.length).toBe(1)
  expect(s.profile.clear.hits).toBe(1)
  expect(s.history[0].review?.issue).toBe('clean')
  expect(s.history[0].hit).toBe(true)
 })
 it('never counts automatic reflexes or learns from inputs after disabling, pauses and hand changes',()=>{
  const s=new Session()
  s.enable(true)
  const auto={...swing,id:'reflex'}
  s.bind(auto,'clear');s.finish(auto,true)
  s.bind(swing,'clear');s.interrupt();s.finish(swing,true)
  s.bind(swing,'clear');s.select(1,'left');s.finish(swing,true)
  s.enable(false);s.bind(swing,'clear');s.finish(swing,true)
  expect(s.history).toHaveLength(0)
  expect(s.profile.clear.attempts).toBe(0)
 })
 it('keeps progress without a camera, survives storage errors and limits history',()=>{
  const s=new Session({getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}})
  s.enable(true)
  for(let i=0;i<20;i++){
   const item={...swing,id:String(i)}
   s.bind(item,'clear');s.finish(item,true)
  }
  expect(s.profile.clear.hits).toBe(20)
  expect(s.history).toHaveLength(12)
  expect(s.persistent).toBe(false)
  expect(s.equip('punch')).toBe(true)
  s.erase()
  expect(s.history.length).toBe(0)
  expect(s.equipped).toBeUndefined()
 })
})

it('keeps a deliberate low drop out of the overhead form model, including the review exchange',async()=>{
 const {share,loadReview}=await import('./share')
 const s=new Session()
 s.enable(true)
 const block={...swing,shot:'drop' as const,touch:.77}
 s.bind(block,'drop',400)
 for(let i=0;i<=840;i+=40){
  const f=frame(i)
  const landmarks=[...f.landmarks]
  landmarks[16]={...landmarks[16],y:.58+.00017*Math.abs(400-i)}
  s.push({...f,landmarks})
 }
 s.finish(block,true)
 const result=s.history[0].review!
 expect(result.issue).toBe('clean')
 expect(s.profile.drop.hits).toBe(1)
 expect(s.profile.drop.styles).toHaveLength(0)
 expect(loadReview(share(result),'clear').issue).toBe('clean')
})

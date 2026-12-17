import {test,expect} from 'vitest'
import {features,fit,sample} from './fit'
import {motion} from './library'
import {strokes} from '../sim/drill'

test('video fitting rejects missing joints, implausible inputs and insufficient coverage',()=>{
 expect(features([],0)).toBeUndefined()
 expect(features(Array(33).fill({x:0,y:0,z:0,visibility:0}),0)).toBeUndefined()
 expect(()=>fit([])).toThrow()
})
test('normalized left and right strokes agree across scales',()=>{
 const points=Array.from({length:33},(_,i)=>({x:i%2?-.12:.12,y:i<17?-.5:0,z:i*.013}))
 const flipped=points.map((_,i)=>{
  const p=points[i+(i%2?1:-1)]??points[i]
  return {x:-p.x*1.1,y:p.y*1.1,z:p.z*1.1}
 })
 const left=features(flipped,0,true)!
 const right=features(points,0)!
 for(const [i,value] of left.values.entries())expect(value).toBeCloseTo(right.values[i],5)
})
test('local fit preserves impact time and rejects low confidence noise',()=>{
 const frames=Array.from({length:25},(_,i)=>({t:(i-12)/24,values:Array(17).fill((i-12)/24),weight:1}))
 frames.push({t:0,values:Array(17).fill(10),weight:.000001})
 const curve=fit(frames)
 expect(sample(curve,0)[0]).toBeCloseTo(0,3)
 expect(sample(curve,-.27)[0]).toBeCloseTo(-.27,2)
 expect(sample(curve,.13)[0]).toBeCloseTo(.13,2)
})
test('three roles share motion curves that cover five return techniques',()=>{
 for(const shot of strokes.filter(shot=>shot!=='serve')){
  const tracks=[0,1,2].map(id=>motion(id,shot)!)
  expect(new Set(tracks.map(t=>JSON.stringify(t))).size).toBe(1)
  for(const track of tracks){
   expect(track.length).toBe(25)
   expect(track.every(row=>row.length===17&&row.every(Number.isFinite))).toBe(true)
  }
 }
})

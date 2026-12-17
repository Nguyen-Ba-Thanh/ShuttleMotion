import {test,expect} from 'vitest'
import {LiveTracker,contactBlend} from './live'
import type {PoseFrame} from '../vision/types'
function frame(ms:number,lift=.5):PoseFrame{
 const points=Array.from({length:33},(_,i)=>({x:i%2?.1:-.1,y:0,z:0,visibility:1}))
 for(const i of [11,12,13,14,15,16]){
  points[i].x=(i%2?1:-1)*(.2+.09*Math.floor((i-11)/2))
  points[i].y=i<13?-.5:i%2?.1*(i-15):-.5-(i-12)*lift/4
 }
 for(const i of [25,26,27,28])points[i].y=i<27?.43:.88
 return {seq:ms,captureMs:ms,width:640,height:480,landmarks:points.map(p=>({...p,x:p.x+.5})),worldLandmarks:points,handedness:'right'}
}
test('world pose follows anatomical right wrist, depth, and scale independent limb lengths',()=>{
 const t=new LiveTracker()
 t.push(frame(0))
 const f=t.read(100)!
 expect(f.right.wrist.y).toBeGreaterThan(.4)
 expect(f.left.wrist.y).toBeLessThan(-.4)
 expect(f.right.wrist.x).toBeGreaterThan(0)
 expect(f.right.elbow.length()).toBeCloseTo(.34)
 expect(f.right.ankle.y+f.height).toBeCloseTo(.09)
 expect(f.weight).toBe(1)
})
test('stale samples cannot overwrite a newer pose and loss fades to the authored pose',()=>{
 const t=new LiveTracker()
 t.push(frame(100));t.push(frame(70,-.5))
 expect(t.read(190)!.right.wrist.y).toBeGreaterThan(0)
 expect(t.read(380)!.weight).toBeLessThan(1)
 expect(t.read(600)).toBeUndefined()
 t.push(frame(700,-.5))
 expect(t.read(810)!.right.wrist.y).toBeLessThan(0)
 t.reset()
 expect(t.read(820)).toBeUndefined()
})
test('occluded arm falls back without losing the tracked arm, invalid torso is rejected',()=>{
 const t=new LiveTracker()
 const f=frame(0)
 const hidden=f.worldLandmarks!.map((p,i)=>i===16?{...p,visibility:.1}:p)
 t.push({...f,worldLandmarks:hidden})
 expect(t.read(100)!.right.arm).toBe(0)
 expect(t.read(100)!.left.arm).toBe(1)
 t.reset()
 t.push({...f,worldLandmarks:hidden.map(p=>({...p,x:NaN}))})
 expect(t.read(100)).toBeUndefined()
})
test('only a brief contact interval gets full racket control',()=>{
 expect(contactBlend(-.3)).toBe(0)
 expect(contactBlend(0)).toBe(1)
 expect(contactBlend(.11)).toBeLessThan(1)
 expect(contactBlend(.35)).toBe(0)
})

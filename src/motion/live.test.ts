import {test,expect} from 'vitest'
import {Vector3} from 'three'
import {FootPlant,LiveTracker,contactBlend} from './live'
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
test('stance absorbs small motion in court space and releases the toe on lift',()=>{
 const plant=new FootPlant()
 const root=new Vector3(0,0,3.7)
 const foot=()=>new Vector3(.22,.09,.13)
 plant.solve(foot(),root,true)
 root.x=.03
 expect(plant.solve(foot(),root,true).add(root).x).toBeCloseTo(.22)
 const airborne=foot()
 airborne.y=.2
 expect(plant.solve(airborne,root,true).y).toBeCloseTo(.2)
 expect(plant.solve(foot(),root,true).add(root).x).toBeCloseTo(.25)
})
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
test('a measured shaft turns only the selected hand in mirrored camera coordinates',()=>{
 const tracker=new LiveTracker()
 const skeleton=frame(100)
 tracker.push(skeleton)
 const before=tracker.read(160)!
 const point=(x:number)=>({x,y:.5,confidence:.9})
 const points={butt:point(.2),throat:point(.5),tip:point(.7)}
 tracker.push({...frame(166),racket:{x:.2,y:.4,w:.5,h:.2,confidence:.9,points}})
 const after=tracker.read(200)!
 expect(after.right.shaft.x).toBeLessThan(-.5)
 expect(after.left.shaft.distanceTo(before.left.shaft)).toBeLessThan(.001)
})

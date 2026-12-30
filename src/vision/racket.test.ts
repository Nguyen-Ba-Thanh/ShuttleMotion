import { expect,test } from 'vitest'
import { decode,manifest } from './racket'
test('decodes overlapping detections and removes letterbox padding',()=>{
  const boxes=decode(new Float32Array([160,160,160,160,80,80,48,48,.91,.52]),2,320,640,360,.4,.45)
  expect(boxes).toHaveLength(1)
  expect(boxes[0].x).toBeCloseTo(.375)
  expect(boxes[0].y).toBeCloseTo(.367,2)
})
test('rejects a generic detector manifest and missing digest',()=>{
  expect(()=>manifest(JSON.stringify({schema:1,className:'tennis_racket',size:640,layout:'1x5xN',confidence:.4,iou:.45,sha256:'0'.repeat(64)}))).toThrow()
  expect(()=>manifest('{}')).toThrow()
})
test('pose contract requires ordered handle, throat and tip',()=>{
 const pose={schema:2,className:'badminton_racket',size:320,layout:'1x14xN',confidence:.4,iou:.45,sha256:'0'.repeat(64)}
 expect(()=>manifest(JSON.stringify(pose))).toThrow()
 expect(()=>manifest(JSON.stringify({...pose,keypoints:['tip','throat','butt']}))).toThrow()
 expect(manifest(JSON.stringify({...pose,keypoints:['butt','throat','tip']})).schema).toBe(2)
})
test('pose decoder undoes padding and suppresses a hidden, inverted or implausible shaft',()=>{
 const box=(tip=70,q=.87,throat=140)=>decode(new Float32Array([160,160,80,180,.91,160,250,.93,160,throat,.88,160,tip,q]),1,320,640,360,.4,.45)[0]
 expect(box().points?.butt.y).toBeCloseTo(1)
 expect(box().points?.tip.y).toBeCloseTo(0)
 expect(box(70,.21).points).toBeUndefined()
 expect(box(69).points).toBeUndefined()
 expect(box(70,.9,252).points).toBeUndefined()
 expect(box(248).points).toBeUndefined()
})

test('five-point head requires opposite sides and falls back to shaft when the rim is uncertain',()=>{
 const m={schema:3,view:'wrist',className:'badminton_racket',size:160,layout:'1x20xN',confidence:.3,iou:.45,sha256:'0'.repeat(64),keypoints:['butt','throat','tip','rimA','rimB']}
 expect(manifest(JSON.stringify(m)).schema).toBe(3)
 expect(()=>manifest(JSON.stringify({...m,layout:'1x14xN'}))).toThrow()
 const get=(x:number)=>decode(new Float32Array([80,80,50,102,.9,80,130,.96,80,70,.87,80,30,.96,65,50,.94,x,50,.95]),1,160,160,160,.3,.45)[0].points
 expect(get(95)?.rimA?.x).toBeCloseTo(65/160)
 expect(get(95)?.rimB?.x).toBeCloseTo(95/160)
 expect(get(73)?.rimA).toBeUndefined()
 expect(get(73)?.tip.y).toBeCloseTo(30/160)
})

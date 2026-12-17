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

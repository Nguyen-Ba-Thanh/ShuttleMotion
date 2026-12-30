import {expect,test} from 'vitest'
import {wristView,projectBox} from './wrist'
import {manifest} from './racket'

test.each([640,1280])('projects crop back to camera coordinates at width %i',width=>{
 const height=width===640?480:720
 const landmarks=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}))
 landmarks[12].y=.3
 landmarks[24].y=.5
 landmarks[16].x=.92
 const frame={captureMs:80,seq:1,landmarks,width,height,handedness:'right' as const}
 const view=wristView(frame)!
 const point={x:.5,y:.5,confidence:.9}
 const box=projectBox({x:.3,y:.3,w:.55,h:.4,confidence:.9,points:{butt:point,throat:point,tip:{...point,y:.32}}},view)!
 expect(box.points?.butt.x).toBeCloseTo(.92)
 expect(box.points?.butt.y).toBeCloseTo(.5)
 expect(box.x+box.w).toBeCloseTo(1)
 expect(projectBox({x:.92,y:.3,w:.08,h:.2,confidence:.88},view)).toBeUndefined()
 landmarks[16].visibility=.25
 expect(wristView(frame)).toBeUndefined()
 expect(wristView({...frame,handedness:'left'})).toBeDefined()
})
test('160px crop weights are explicitly marked to prevent full frame misuse',()=>{
 const info={schema:2,size:160,confidence:.35,iou:.45,sha256:'0'.repeat(64),className:'badminton_racket',layout:'1x14xN',keypoints:['butt','throat','tip']}
 expect(()=>manifest(JSON.stringify(info))).toThrow()
 expect(manifest(JSON.stringify({...info,view:'wrist'})).size).toBe(160)
 expect(()=>manifest(JSON.stringify({...info,view:'other'}))).toThrow()
})

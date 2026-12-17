import {expect,test} from 'vitest'
import {footPose} from './feet'

test('footwork samples reject occluded or static feet and measure lead foot height',()=>{
 const points=Array.from({length:33},(_,i)=>({x:i%2?-.2:.2,y:i<17?-.51:i<25?0:.78,z:0,visibility:.94}))
 points[28].y-=.1
 const row=footPose(points,.1)!
 expect(row.values[0]).toBeCloseTo(.4)
 expect(row.values[2]).toBeCloseTo(.1)
 points[27].visibility=.1
 expect(footPose(points,.1)).toBeUndefined()
})

import {expect,test} from 'vitest'
import {region,refineRegion} from './crop'

test('refinement follows the median visible shoulder position, without trusting a single detection',()=>{
 const shoulders=Array.from({length:10},()=>({x:.5,y:.23,width:.05}))
 const rect=[320,324,640,360] as const
 expect(refineRegion(1280,720,rect,shoulders.slice(0,4))).toBeUndefined()
 expect(refineRegion(1280,720,rect,[...shoulders,{x:.84,y:.37,width:.1}])).toEqual([512,279,256,256])
 expect(refineRegion(1280,720,rect,shoulders.map(p=>({...p,width:.34})))).toBeUndefined()
})
test('video region stays within source dimensions at the corners',()=>{
 expect(region(1280,720,1,0,0)).toEqual([0,0,1280,720])
 expect(region(1280,720,2,0,1)).toEqual([0,360,640,360])
 expect(region(1280,720,2,1,0)).toEqual([640,0,640,360])
 expect(region(1280,720,2,.5,.7)).toEqual([320,324,640,360])
 expect(region(1280,720,NaN,.5,.5)).toEqual([0,0,1280,720])
})

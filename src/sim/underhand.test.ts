import {test,expect} from 'vitest'
import {angles,racket} from './drill'

test.each([1,-1])('serve crosses toward the free hand and lift rises below the waist, side %d',hand=>{
 const origin={x:0,y:0,z:0}
 const hit=racket(origin,'serve',0,hand)
 expect(hit).toEqual({x:-hand*.035,y:1.05,z:-.75})
 expect(racket(origin,'serve',-.15,hand).x*hand).toBeGreaterThan(.25)
 expect(racket(origin,'serve',.15,hand).x*hand).toBeLessThan(-.1)
 expect(racket(origin,'lift',0,hand).y).toBeCloseTo(.68)
 for(const stroke of ['serve','lift'] as const){
  for(let k=-18;k<19;k++){
   const t=k/100
   const a=racket(origin,stroke,t-.01,hand)
   const b=racket(origin,stroke,t,hand)
   expect(b.y).toBeGreaterThan(a.y)
   expect(b.z).toBeLessThan(a.z)
   expect(angles(stroke,t,hand).x).toBeGreaterThan(angles(stroke,t-.01,hand).x)
  }
 }
})

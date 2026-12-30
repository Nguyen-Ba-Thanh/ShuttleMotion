import { expect,test } from 'vitest'
import { defaultQuad, homography, viewport } from './mapping'
test('mirror and crop round trip across viewport sizes',()=>{
  for(const [w,h] of [[320,180],[800,600],[1280,720]])for(const mirror of [true,false])for(const cover of [true,false]){
    const t=viewport(w,h,640,480,mirror,cover)
    const source={x:.19,y:.87}
    const p=t.read(t.draw(source))
    expect(p.x).toBeCloseTo(source.x)
    expect(p.y).toBeCloseTo(source.y)
  }
})
test('homography maps corners and rejects reversed or crossed corners',()=>{
  const map=homography(defaultQuad)!
  expect(map(defaultQuad[0]).x).toBeCloseTo(-1)
  expect(map(defaultQuad[2]).y).toBeCloseTo(0)
  expect(homography([defaultQuad[0],defaultQuad[2],defaultQuad[1],defaultQuad[3]])).toBeUndefined()
  expect(homography([defaultQuad[3],defaultQuad[2],defaultQuad[1],defaultQuad[0]])).toBeUndefined()
})

test('floor target under the feet has subpixel roundtrip error after camera resize',()=>{
 const f=homography(defaultQuad)!
 for(const x of [-.7,0,.55])for(const y of [.24,.5,.78]){
  const p=f.inverse({x,y})
  for(const mirror of [false,true]){
   const v=viewport(1280,720,640,480,mirror)
   const q=f(v.read(v.draw(p)))
   expect(Math.hypot(q.x-x,q.y-y)*1280).toBeLessThan(.001)
  }
 }
})

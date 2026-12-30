import {test,expect} from 'vitest'
import {FaceReadout} from './face'
import {orient} from '../calibration/play'
import {projectBox} from './wrist'

const sample=(t:number,d:number)=>{
 const point=(x:number,y:number)=>({x:x-d,y:y+d,confidence:1})
 const points={butt:point(.5,.8),throat:point(.5,.5),tip:point(.5,.3),rimA:point(.43,.4),rimB:point(.57,.4)}
 return {width:640,height:480,captureMs:t,seq:t,handedness:'right' as const,landmarks:[],
 racket:{x:.2,y:.2,w:.6,h:.7,confidence:1,points}}
}
test('project rim and shaft once, normalize mirrored order, avoid invented angles',()=>{
 const f=sample(0,0)
 const rear=orient(f,true)
 expect(rear.racket?.points?.rimA?.x).toBeCloseTo(.43)
 const b=projectBox(f.racket,{x:.25,y:.25,w:.5,h:.5})
 expect(b?.points?.rimB?.x).toBeCloseTo(.535)
 const r=new FaceReadout()
 expect(r.read(f)?.angle).toBe(0)
 expect(r.read(sample(120,.15))?.cue).toBe('Vung chéo phải')
 expect(r.read({...f,captureMs:440,racket:undefined})).toBeUndefined()
 expect(r.read(sample(560,.15))?.cue).toBe('')
})


test('rim tilt steers returns, stale data uses swing, only aligned extremes risk the line',()=>{
 const reader=new FaceReadout()
 const f=sample(100,0)
 f.racket.points.rimB.y=.52
 reader.read(f)
 expect(reader.aim(110,0)).toBeGreaterThan(.35)
 expect(reader.aim(430,-1)).toBeCloseTo(-.74)
 reader.reset()
 f.racket.points.rimB.x=.47
 reader.read(f)
 expect(reader.aim(120,1)).toBeGreaterThan(1.16)
 expect(reader.aim(120,-1)).toBeLessThan(1)
})

test('one inverted sample or a delayed detection cannot reverse a stable forehand',()=>{
 const readout=new FaceReadout()
 for(const t of [0,50,100,150]){
  const f=sample(t,0)
  f.racket.points.rimB.y=.53
  readout.read(f)
 }
 const bad=sample(200,0)
 bad.racket.points.rimB.y=.27
 readout.read(bad)
 expect(readout.aim(205,0)).toBeGreaterThan(.25)
 readout.read({...bad,captureMs:50})
 expect(readout.aim(205,0)).toBeGreaterThan(.25)
 readout.read({...bad,captureMs:250})
 expect(readout.aim(260,0)).toBeLessThan(0)
})

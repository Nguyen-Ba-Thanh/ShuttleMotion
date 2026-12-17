import { expect,test } from 'vitest'
import { Heuristic } from './recognizer'
import type { PoseFrame } from '../vision/types'

function pose(ms:number,wrist:[number,number],free:[number,number]=[.5,.46],mirrored=false):PoseFrame {
  const landmarks=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:1}))
  const place=(i:number,x:number,y:number)=>{landmarks[i]={x:mirrored?1-x:x,y,z:0,visibility:1}}
  place(11,.4,.4);place(12,.6,.4);place(23,.44,.57);place(24,.56,.57)
  place(mirrored?15:16,...wrist);place(mirrored?16:15,...free)
  place(29,.42,.88);place(30,.58,.88)
  return {seq:ms,captureMs:ms,width:1280,height:720,landmarks,handedness:mirrored?'left':'right'}
}
test('one lateral swing emits once and mirrors signed direction',()=>{
  for(const left of [false,true]){
    const r=new Heuristic()
    const motions:[number,number,number][]=[[0,.69,.49],[70,.70,.49],[110,.63,.49],[145,.51,.49],[184,.42,.49],[220,.49,.49]]
    const events=motions.flatMap(([ms,x,y])=>r.update(pose(ms,[x,y],[.5,.46],left)))
    expect(events.map(e=>[e.kind,e.direction])).toEqual([['drive',left?-1:1]])
  }
})
test('single-hand serve, tracking gaps and uncorroborated equipment swings are rejected',()=>{
  const r=new Heuristic()
  r.serving=true
  const serve:[number,number,number][]=[[0,.65,.62],[80,.65,.62],[120,.61,.55],[155,.6,.48],[200,.55,.44]]
  expect(serve.flatMap(([t,x,y])=>r.update(pose(t,[x,y],[.11,.2])))).toEqual([])
  r.reset();r.equipment=true;r.serving=false
  const drive:[number,number,number][]=[[0,.69,.49],[70,.70,.49],[110,.63,.49],[145,.51,.49],[400,.42,.49]]
  expect(drive.flatMap(([t,x,y])=>r.update(pose(t,[x,y])))).toEqual([])
})
test.each([
  ['smash',[[.66,.27],[.66,.27],[.65,.34],[.62,.44]]],
  ['clear',[[.65,.23],[.65,.23],[.60,.23],[.51,.23]]],
  ['drop',[[.65,.28],[.65,.28],[.64,.304],[.63,.329],[.62,.355],[.61,.38]]],
  ['lift',[[.65,.69],[.65,.69],[.64,.595],[.60,.54]]],
] as const)('recognizes the synthetic %s cue',(kind,positions)=>{
  const times=[0,70,110,150,190,230]
  const r=new Heuristic()
  const events=positions.flatMap(([x,y],i)=>r.update(pose(times[i],[x,y])))
  expect(events.map(e=>e.kind)).toEqual([kind])
})
test('coordinated presentation and release enables a serve',()=>{
  const r=new Heuristic();r.serving=true
  const a=r.update(pose(0,[.64,.62],[.52,.48]))
  const b=r.update(pose(80,[.64,.62],[.52,.48]))
  const c=r.update(pose(125,[.61,.562],[.53,.64]))
  const d=r.update(pose(166,[.59,.494],[.53,.65]))
  expect([...a,...b,...c,...d].map(e=>e.kind)).toEqual(['serve'])
})

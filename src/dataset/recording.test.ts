import { expect,test } from 'vitest'
import { Recorder,csv,replay } from './recording'
import { defaultQuad } from '../calibration/mapping'
test('recording is opt-in and stores relative timestamps and missing coordinates',()=>{
  const r=new Recorder()
  const frame={seq:1,captureMs:100,width:640,height:480,handedness:'right' as const,landmarks:[]}
  r.add(frame,[])
  expect(r.clip).toBeUndefined()
  r.start(defaultQuad,'drive','left')
  r.add(frame,[])
  r.add({...frame,seq:2,captureMs:133},[])
  r.stop()
  const clip=r.clip!
  expect(csv(clip).split('\n')).toHaveLength(67)
  const times:number[]=[]
  expect(replay(JSON.stringify(clip),f=>times.push(f.captureMs))).toBe(2)
  expect(times).toEqual([0,33])
  const csvTimes:number[]=[]
  expect(replay(csv(clip),f=>csvTimes.push(f.captureMs))).toBe(2)
  expect(csvTimes).toEqual(times)
  r.clear()
  expect(r.clip).toBeUndefined()
})

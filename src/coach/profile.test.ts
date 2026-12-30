import {describe,expect,it} from 'vitest'
import {newProfile,record,decode,styleAt,unlocked} from './profile'
import type {Review} from './analysis'
const trace=Array.from({length:9},(_,i)=>({t:i*80-320,pose:{arm:{x:.5,y:.09},other:{x:-.5,y:-.09},elbow:{x:1,y:.7},wrist:{x:1,y:1.2},balance:{x:-1,y:.8-i*.15}}}))
const good:Review={shot:'clear',trace,quality:90,issue:'clean',metrics:{elbow:.6,span:1,rise:.5,height:1}}
describe('personal motion memory',()=>{
 it('keeps game success distinct from technique and rejects missed, poor and substituted examples',()=>{
  const p=newProfile()
  for(let i=0;i<5;i++){
   record(p,'clear',false,good)
   record(p,'clear',true,{...good,quality:62})
   record(p,'clear',true,{...good,issue:'low'})
   record(p,'clear',true,{...good,shot:'drop'})
  }
  expect(unlocked(p,'punch')).toBe(true)
  expect(p.clear.styles).toHaveLength(0)
  expect(p.clear.issues.low).toBe(5)
  expect(p.drop.good).toBe(5)
 })
 it('waits for three clean examples then personalizes outside the contact lock only',()=>{
  const p=newProfile()
  record(p,'clear',true,good);record(p,'clear',true,good)
  expect(styleAt(p,'clear',-.2)).toBeUndefined()
  for(let i=0;i<32;i++)record(p,'clear',true,good)
  expect(p.clear.styles).toHaveLength(9)
  const decoded=decode(JSON.stringify(p))
  expect(styleAt(decoded,'clear',-.2)!.balance).toBeGreaterThan(0)
  expect(styleAt(decoded,'clear',.2)!.balance).toBeLessThan(0)
  expect(styleAt(decoded,'clear',0)).toBeUndefined()
  expect(JSON.stringify(decoded)).not.toMatch(/wrist|trace|captureMs|landmarks|visibility/)
 })
 it('resets corrupted values safely',()=>{
  for(const value of ['','{}','null','[1]','{"clear":{"hits":-1,"styles":[{}]}}'])
   expect(decode(value)).toEqual(newProfile())
 })
})

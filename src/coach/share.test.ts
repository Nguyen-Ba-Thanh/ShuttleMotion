import {describe,it,expect} from 'vitest'
import {loadReview,share} from './share'
import {analyse,observe} from './analysis'
import {csv,type Clip} from '../dataset/recording'
const clip:Clip={schema:1,action:'clear',session:'sensitive',id:'123',direction:'left',quad:[] as unknown as Clip['quad'],predictions:[],
 frames:Array.from({length:21},(_,i)=>{
 const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.98}))
 p[11].x=.6;p[12].x=.4;p[14].x=.32;p[14].y=.44
 p[16].x=.34;p[16].y=.24+Math.abs(i-10)*.026
 return {width:600,height:600,captureMs:i*40,seq:i,landmarks:p,handedness:'right'}
 })}
describe('review exchange',()=>{
 it('recalculates the cue on import without storing a face, identity or source time',()=>{
  const r=analyse('clear',400,clip.frames.map(observe))
  const json=share(r)
  expect(json).not.toMatch(/sensitive|seq|wrist|landmarks|400|quality|issue/)
  expect(loadReview(json,'drop').issue).toBe(r.issue)
  expect(loadReview(json,'drop').shot).toBe('clear')
 })
 it('supports existing local keypoint recordings and an explicit motion time',()=>{
  for(const data of [csv(clip),JSON.stringify(clip)]){
   expect(loadReview(data,'clear',400).issue).toBe('clean')
   expect(loadReview(data,'drop',2000).issue).toBe('gap')
  }
 })
 it('rejects hostile files and invalid coordinates',()=>{
  for(const s of ['{}','null','{"schema":1,"frames":[]}','{"format":"sm-review-1","shot":"toString","rows":[]}','{"schema":1,"frames":[{"landmarks":[],"captureMs":1}]}'])expect(()=>loadReview(s,'serve')).toThrow()
 })
})

import {expect,it} from 'vitest'
import {recommend,summary,RoundNotes} from './advice'
import {newProfile} from './profile'

it('uses repeated camera cues before suggesting the nearest unlock and retires resolved cues',()=>{
 const p=newProfile()
 expect(recommend(p)).toBeUndefined()
 p.drive.hits=4;p.drive.attempts=4
 expect(recommend(p)?.shot).toBe('drive')
 p.smash.recent=['low','low','clean','elbow','clean']
 expect(recommend(p)?.issue).toBe('low')
 p.smash.recent.push('clean','clean','clean','clean','clean')
 expect(recommend(p)?.shot).toBe('drive')
 p.drive.hits=5;p.drive.attempts=5
 expect(recommend(p)?.shot).not.toBe('drive')
})
it('reports the current practice block separately and never grades a dropped frame',()=>{
 const notes=new RoundNotes()
 expect(notes.text()).toBe('')
 notes.add({shot:'drop',hit:true,learned:true,newSkill:'cut'})
 notes.add({shot:'drive',hit:true,learned:false,review:{shot:'drive',trace:[],quality:0,issue:'gap'}})
 expect(notes.text()).toContain('Chém chéo')
 expect(notes.text()).toContain('Bỏ qua 1')
 expect(notes.text()).not.toContain('0/1')
})
it('exports only fixed labels and counts, no user reference, keypoint data or browser identifiers',()=>{
 const p=newProfile()
 p.serve.good=2;p.serve.skipped=3
 p.serve.styles.push([.4,0,0,0,0,0])
 const csv=summary(p)
 expect(csv.trim().split('\n')).toHaveLength(7)
 expect(csv).toContain('serve,0,0,2,0,3,1')
 expect(csv).not.toMatch(/\.4|session|wrist|timestamp|captureMs/)
})

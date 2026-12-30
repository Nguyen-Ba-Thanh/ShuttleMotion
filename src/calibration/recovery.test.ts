import {expect,test} from 'vitest'
import {Recovery} from './recovery'

test('measures the first stable return from the wing in capture milliseconds',()=>{
 const coach=new Recovery()
 coach.start(100,.65)
 coach.sample(200,.08)
 coach.sample(270,.38)
 coach.sample(370,.22)
 coach.sample(450,.18)
 expect(coach.count).toBe(0)
 coach.sample(550,.12)
 expect(coach.latest).toBe(270)
 expect(coach.mean).toBe(270)
 coach.start(650,.12)
 coach.sample(720,0)
 expect(coach.count).toBe(1)
})
test('losing sight, a stalled camera or a pause cannot produce a recovery',()=>{
 const c=new Recovery()
 c.start(0,.4)
 c.sample(600,0)
 c.sample(760,0)
 c.start(1000,-.7)
 c.cancel()
 c.sample(1100,0)
 c.sample(1300,0)
 expect(c.count).toBe(0)
})

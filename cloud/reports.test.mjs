import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {record,report} from './reports.mjs'
function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 return {prepare:sql=>({bind:(...args)=>()=>({results:db.prepare(sql).all(...args)})}),batch:q=>q.map(f=>f())}
}
const match={id:'a'.repeat(32),kind:'pvp',mode:'keyboard',arena:0,goal:5,seconds:10,finished:0,best:3,ping:50,route:'relay'}
const first={sid:'b'.repeat(32),uid:'c'.repeat(32),online:15,play:10,watch:0,stars:4,visible:1,device:'desktop',frames:10,tracked:9,racket:2,lag:130,feedback:'hi',match}
test('two consenting players, repeat delivery, late packets, spectator, expiry and UTC+7',async()=>{
 const db=fixture(),now=Date.parse('2026-01-01T17:00Z')
 record(db,first,now)
 record(db,first,now)
 record(db,{...first,sid:'e'.repeat(32),uid:'d'.repeat(32),match:{...match,finished:1}},now)
 record(db,{...first,sid:'f'.repeat(32),match:null,play:0,watch:10},now)
 record(db,{...first,online:12,play:8},now)
 const r=await report(db,1,now)
 assert.equal(r.total.visits,3)
 assert.equal(r.total.live,2)
 assert.equal(r.total.play,20)
 assert.equal(r.total.users,2)
 assert.equal(r.total.peak,2)
 assert.equal(r.daily[0].day,'2026-01-02')
 assert.equal(r.matches[0].finished,1)
 assert.equal(r.matches[0].games,1)
 assert.equal((await report(db,1,now+91000)).total.live,0)
 assert.equal((await report(db,1,now+86400000)).total.users,0)
 record(db,{...first,sid:'1'.repeat(32),match:null},now+86400000)
 const later=await report(db,7,now+2*86400000)
 assert.equal(later.cohorts[0].retained,1)
 assert.equal(later.cohorts[0].eligible,2)
})
test('invalid input cannot record a session',async()=>{
 const db=fixture()
 for(const p of [{play:20},{racket:11},{stars:7},{match:{...match,kind:'viewer'}},{feedback:'x'.repeat(241)}])assert.equal(record(db,{...first,...p}),undefined)
 assert.equal((await report(db,30)).total.users,0)
})

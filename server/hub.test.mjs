import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {attach} from './hub.mjs'
import {openStats,summary} from './stats.mjs'

test('rooms enforce roles, random pairing, chat isolation and departure',async t=>{
 const server=createServer()
 const hub=attach(server,':memory:')
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>{hub.close();server.close()})
 const connect=async()=>{
  const origin='http://127.0.0.1:'+server.address().port
  const ws=new WebSocket(origin.replace('http','ws')+'/live',{origin})
  const messages=[]
  ws.on('message',s=>messages.push(JSON.parse(s)))
  await once(ws,'open')
  return {
   send:(kind,fields={})=>ws.send(JSON.stringify({kind,...fields})),
   messages,
   async next(kind){
    for(let i=0;i<100;i++){
     const index=messages.findIndex(m=>m.kind===kind)
     if(index>=0)return messages.splice(index,1)[0]
     await new Promise(r=>setTimeout(r,10))
    }
    assert.fail('missing '+kind)
   }
  }
 }
 const a=await connect(),b=await connect(),s=await connect(),outside=await connect()
 a.send('create',{mode:'camera',limit:10,world:4})
 const {code}=await a.next('waiting')
 assert.match(code,/^\d{6}$/)
 b.send('list')
 assert.equal((await b.next('list')).rooms[0].mode,'camera')
 b.send('random',{mode:'keyboard'})
 await b.next('error')
 b.send('join',{mode:'keyboard',code})
 assert.match((await b.next('error')).text,/camera/i)
 b.send('join',{code})
 await b.next('error')
 b.send('random',{mode:'camera'})
 assert.equal((await b.next('begin')).role,'guest')
 assert.equal((await a.next('begin')).role,'host')
 b.send('hit',{mode:'keyboard',shot:'serve'})
 b.send('control',{mode:'camera',camera:false})
 s.send('watch',{code,mode:'keyboard'})
 assert.equal((await s.next('begin')).world,4)
 s.send('hit');s.send('state');s.send('chat',{text:'Đẹp!'})
 assert.equal((await a.next('chat')).text,'Đẹp!')
 s.send('emoji',{text:'👏'})
 assert.equal((await b.next('emoji')).text,'👏')
 s.send('emoji',{text:'🔥'})
 await s.next('error')
 assert.equal(a.messages.some(m=>m.kind==='hit'),false)
 assert.equal(b.messages.some(m=>m.kind==='state'),false)
 assert.equal(outside.messages.some(m=>m.kind==='chat'),false)
 assert.equal(a.messages.some(m=>m.kind==='control'),false)
 b.send('hit',{mode:'camera',shot:'serve'})
 assert.equal((await a.next('hit')).shot,'serve')
 a.send('state',{mode:'camera',score:[1,0],winner:-1})
 assert.deepEqual((await s.next('state')).score,[1,0])
 b.send('leave')
 await s.next('ended'); await a.next('ended')
 outside.send('join',{code})
 await outside.next('error')
})

test('anonymous sessions separate play and watch, ratings update once',()=>{
 const stats=openStats(':memory:')
 const row={user:'a'.repeat(32),session:'b'.repeat(32),play:12,watch:4,rating:5}
 stats.record(row)
 stats.record({...row,rating:4})
 stats.record({...row,user:'c'.repeat(32),session:'invalid'})
 const {total}=summary(stats.db)
 assert.equal(total.users,1)
 assert.equal(total.play,12)
 assert.equal(total.watch,4)
 assert.equal(total.stars,4)
 assert.equal(total.ratings,1)
 stats.db.close()
})

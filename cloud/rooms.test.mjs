import {test} from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
const root=process.env.SM_EDGE||'http://127.0.0.1:8792'
const origin=process.env.SM_ORIGIN||'https://nguyen-ba-thanh.github.io'
function client(t){
 const ws=new WebSocket(root.replace('http','ws')+'/live',{origin})
 const inbox=[]
 ws.on('message',data=>inbox.push(JSON.parse(data)))
 t.after(()=>ws.terminate())
 return {open:new Promise((ok,fail)=>{ws.once('open',ok);ws.once('error',fail)}),
 send:(kind,extra={})=>ws.send(JSON.stringify({kind,mode:'keyboard',...extra})),
 async read(kind){
  for(let n=0;n<160;n++){
   const i=inbox.findIndex(m=>m.kind===kind)
   if(i!==-1)return inbox.splice(i,1)[0]
   await new Promise(ok=>setTimeout(ok,30))
  }
  throw Error('Expected '+kind+'; got '+inbox.map(m=>m.kind))
 }}
}
test('private reports, origin guard and invalid data',async()=>{
 assert.equal((await fetch(root+'/report')).status,401)
 assert.equal((await fetch(root+'/stats',{method:'POST',body:'{}'})).status,403)
 assert.equal((await fetch(root+'/stats',{method:'POST',body:'{}',headers:{origin}})).status,400)
})
test('WSS relay, modes, spectator, status, leaving',async t=>{
 const [a,b,c]=[client(t),client(t),client(t)]
 await Promise.all([a.open,b.open,c.open])
 a.send('create',{limit:5,world:1})
 const {code}=await a.read('waiting')
 b.send('list')
 assert.ok((await b.read('list')).rooms.some(r=>r.code===code))
 b.send('join',{code,mode:'camera'})
 assert.match((await b.read('error')).text,/bàn phím/)
 b.send('join',{code})
 assert.equal((await a.read('begin')).match,(await b.read('begin')).match)
 c.send('watch',{code})
 assert.equal((await c.read('begin')).role,'viewer')
 c.send('emoji',{text:'🏸'})
 assert.equal((await a.read('emoji')).text,'🏸')
 a.send('state',{score:[1,0],winner:-1})
 assert.deepEqual((await b.read('state')).score,[1,0])
 assert.deepEqual((await c.read('state')).score,[1,0])
 b.send('control',{camera:false})
 await a.read('control')
 b.send('leave')
 await a.read('ended')
 await c.read('ended')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {racketHandler} from './private-racket.mjs'

test('only exact same-origin opted-in RGB requests can invoke inference',async t=>{
 let calls=0
 const server=createServer(racketHandler(async bytes=>{
  calls++
  assert.equal(bytes.length,76800)
  return Array(20).fill(.7)
 }))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const url=origin+'/api/racket'
 const post=(overrides={},n=76800)=>fetch(url,{method:'POST',headers:{
  origin,'Content-Type':'application/octet-stream','X-Racket-Consent':'session',...overrides},body:Buffer.alloc(n)})
 assert.equal((await fetch(url)).status,405)
 assert.equal((await post({origin:'https://example.org'})).status,403)
 assert.equal((await post({'X-Racket-Consent':''})).status,403)
 assert.equal((await post({},100)).status,413)
 const response=await post()
 assert.equal(response.headers.get('Cache-Control'),'no-store')
 assert.equal((await response.json()).length,20)
 assert.equal(calls,1)
})

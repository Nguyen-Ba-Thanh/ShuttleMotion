import {execFileSync} from 'node:child_process'
import {appendFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {config,retry} from './config.mjs'
const [target,action,version]=process.argv.slice(2)
const {file,revision,edge,origin}=config(target)
function wr(args,json=false){
 const output=execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args,'-c',file],{
  stdio:['ignore',json?'pipe':'inherit','inherit'],encoding:'utf8',
  env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true'}
 })
 if(json)return JSON.parse(output)
}
async function health(){
 const r=await fetch(edge+'/health',{signal:AbortSignal.timeout(8000)})
 assert.equal(r.status,200)
 return r.headers.get('x-backend-revision')
}
function result(k,v){
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,k+'='+v+'\n')
}
if(action==='rollback'){
 assert.match(version,/^[a-f\d-]{36}$/)
 wr(['rollback',version,'--yes','--message','Restore previous verified release'])
}else if(action==='deploy'){
 const current=await health().catch(()=>null)
 if(process.env.GITHUB_ACTIONS&&!process.env.CLOUDFLARE_API_TOKEN){
  assert.equal(current,revision,'Cloudflare backend changed. Add CLOUDFLARE_API_TOKEN to the cloudflare environment before publishing.')
  console.log('::warning::No Cloudflare token. Verified existing API revision. Static staging assets cannot be refreshed.')
  result('unchanged','true')
 }else if(target==='production'&&current===revision){
  console.log('Production API is current')
 }else{
  let old
  if(current!==null||target==='production'){
   const versions=wr(['deployments','status','--json'],true).versions
   assert.equal(versions.length,1,'Cannot replace split deployment')
   old=versions[0].version_id
   result('previous',old)
  }
  wr(['d1','migrations','apply','DB','--remote'])
  wr(['deploy','--var','REVISION:'+revision,'--var','ORIGIN:'+origin])
  result('changed','true')
  await retry(async()=>assert.equal(await health(),revision),18)
 }
}else if(action==='check'){
 await retry(async()=>assert.equal(await health(),revision),5)
 execFileSync(process.execPath,['--test','--test-timeout=35000','cloud/rooms.test.mjs'],{
  stdio:'inherit',env:{...process.env,SM_EDGE:edge,SM_ORIGIN:origin}
 })
}else throw Error('Expected deploy, check or rollback')

import {execFileSync,spawn} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {retry} from './config.mjs'
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const wr='node_modules/wrangler/bin/wrangler.js'
const conf=['-c','cloud/wrangler.toml']
if(!process.argv.includes('--prepared')){
 node('ops/guard.mjs')
 node('--test','cloud/reports.test.mjs')
 node(wr,'d1','migrations','apply','DB','--local',...conf)
 node('ops/site.mjs','local')
}
const dev=spawn(process.execPath,[wr,'dev','--local','--port','8792','--show-interactive-dev-session=false',...conf],{stdio:['ignore','ignore','inherit']})
try{
 await retry(async()=>{
  if(dev.exitCode!==null)throw Error('Local Worker exited')
  if(!(await fetch('http://127.0.0.1:8792/health')).ok)throw Error('Worker not ready')
 },15,1000)
 node('--test','--test-timeout=35000','cloud/rooms.test.mjs')
 mkdirSync('docs/evidence/outdoors',{recursive:true})
 execFileSync(process.execPath,['node_modules/@playwright/test/cli.js','test','e2e/racket-page.spec.ts','e2e/training.spec.ts','e2e/live.spec.ts',
 '-g','Pages loads|camera denial|two browsers without WebRTC','--reporter=line','--retries=1'],{
  stdio:'inherit',env:{...process.env,SM_EDGE_TEST:'1',SHUTTLE_SUBPATH:'1',SHUTTLE_PAGES:'1'}
 })
}finally{dev.kill()}

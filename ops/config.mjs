import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const stages={
 staging:{file:'cloud/staging.toml',name:'shuttlemotion-stage',origin:'https://shuttlemotion-stage.shuttlemotion.workers.dev',db:'ea9552e1-bad8-486b-9885-f87e8bbe692c'},
 production:{file:'cloud/wrangler.toml',name:'shuttlemotion-live',origin:'https://nguyen-ba-thanh.github.io',db:'6adf51f3-dabf-4912-b2d0-fb50b43c62fe'}
}
export function config(target){
 const c=stages[target]
 assert(c&&['staging','production'].includes(target),'Unknown target')
 const contents=readFileSync(c.file,'utf8')
 for(const [key,v] of [['database_id',c.db],['name',c.name],['ORIGIN',c.origin]]){
  assert.equal(contents.match(new RegExp('^'+key+' = "([^"]+)"','m'))?.[1],v,'Unexpected '+target+' '+key)
 }
 assert.equal(contents.includes('[assets]'),target==='staging')
 assert.equal(contents.match(/\[\[d1_databases\]\]/g)?.length,1)
 const hash=createHash('sha256')
 for(const file of [c.file,'cloud/index.mjs','cloud/reports.mjs','cloud/lobby.mjs','cloud/dashboard.html',
 ...readdirSync('cloud/migrations').sort().map(n=>'cloud/migrations/'+n)]){
  hash.update(file+'\0'+readFileSync(file,'utf8').replaceAll('\r\n','\n')+'\0')
 }
 return {...c,edge:'https://'+c.name+'.shuttlemotion.workers.dev',revision:hash.digest('hex')}
}
export const sleep=ms=>new Promise(done=>setTimeout(done,ms))
export async function retry(check,count=12,delay=3000){
 for(let n=1;n<=count;n++){
  try{return await check()}catch(e){
   if(n===count)throw e
   console.log('Retry',n,e.message.slice(0,140));await sleep(delay)
  }
 }
}

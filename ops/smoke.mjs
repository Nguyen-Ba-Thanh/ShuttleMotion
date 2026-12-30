import assert from 'node:assert/strict'
import {config,retry} from './config.mjs'
const target=process.argv[2]
const production=target==='production'
const {edge}=config(target)
const site=production?'https://nguyen-ba-thanh.github.io/ShuttleMotion/':edge+'/'
const expected=process.argv[3]||process.env.GITHUB_SHA
// A rollout can temporarily serve the previous release or fall through to
// the API for a missing asset. Poll fresh responses until one full set agrees.
let attempt=0
const get=async file=>{
 const r=await fetch(site+file+'?release='+expected+'&probe='+attempt,{cache:'no-store',signal:AbortSignal.timeout(16000)})
 assert.equal(r.status,200,file+' returned '+r.status)
 return r
}
await retry(async()=>{
 attempt++
 const release=await (await get('release.json')).json()
 assert.equal(release.target,target)
 assert.equal(release.sha,expected)
 const html=await (await get('')).text()
 assert(html.includes(release.asset)&&html.includes(edge)&&html.includes(edge.replace('https','wss')),'Unexpected site or CSP')
 const script=await (await get(release.asset)).text()
 assert(script.includes(edge),'Browser bundle has wrong API')
 assert((await get('models/racket/racket.json')).headers.get('content-type')?.includes('json'))
 const about=await (await get('about.html')).text()
 assert(about.includes(production?'./ShuttleMotion-':'/'+expected+'.zip'))
 console.log(target,release)
},production?24:36,5000)

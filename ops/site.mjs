import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,cpSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {config} from './config.mjs'
const target=process.argv[2]
const tool=process.platform==='win32'?'powershell.exe':'pwsh'
const url=target==='local'?'http://127.0.0.1:8792':config(target).edge
execFileSync(tool,['-NoProfile','-File','scripts/package-web.ps1','-Pages','-OpenSource'],{
 stdio:'inherit',env:{...process.env,VITE_LIVE_URL:url,VITE_CI_SIM_ONLY:target==='local'&&process.env.GITHUB_ACTIONS?'1':'0'}
})
const out='artifacts/pages-open'
const sha=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.match(sha,/^[0-9a-f]{40}$/)
const index=readFileSync(out+'/index.html','utf8')
assert(index.includes(url)&&index.includes(url.replace(/^http/,'ws')))
const info={sha,target,asset:index.match(/assets\/index-[\w-]+\.js/)[0]}
assert(existsSync(out+'/'+info.asset))
writeFileSync(out+'/release.json',JSON.stringify(info))
if(target==='staging'){
 const stage='artifacts/staging'
 if(existsSync(stage+'/index.html'))throw Error('Use a fresh artifacts/staging directory')
 mkdirSync(stage,{recursive:true})
 cpSync(out,stage,{recursive:true,filter:f=>!f.endsWith('.zip')})
 const about=stage+'/about.html'
 const s=readFileSync(about,'utf8').replace(/href="\.\/ShuttleMotion-[^"]+\.zip" download/,'href="https://github.com/Nguyen-Ba-Thanh/ShuttleMotion/archive/'+sha+'.zip"')
 assert(s.includes(sha))
 writeFileSync(about,s)
}
console.log(info)

// Use the published demonstration corpus locally. Keep only pooled curves and provenance.
import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const shots={
 smash:[[0,.17],[5,.19],[6,.13],[12,.27],[56,.18]],
 drop:[[1,.41],[2,.39],[4,.2],[10,.15],[42,1.02]],
 clear:[[777,.18],[747,.21],[757,.33],[776,.15]],
 lift:[[414,.125],[420,.38],[438,.37]],
 drive:[[241,.12],[259,.15],[287,.38],[306,.39],[303,.25]],
}
const steps={
 rear:[7,17,28,36,49,117,132,173,761,752,768],
 side:[3,9,13,171,177,222,29,35,43,44,55,70,242],
 front:[423,433,468,489,143,144,187,526,575,582,585]
}
const dir=process.argv[2]
if(!dir)throw Error('Provide the demonstration folder')
const browser=await chromium.launch({channel:'chrome'})
const used=new Set(),hashes=new Set()
try{
 const page=await browser.newPage()
 const base='http://127.0.0.1:5173/'
 await page.route(base,route=>route.fulfill({contentType:'text/html',body:'<input type=file><video muted></video>'}))
 await page.goto(base)
 const files={}
 for(const feet of [true,false]){
  const tracks={},report=[]
  for(const [action,batch] of Object.entries(feet?steps:shots)){
   const rows=[]
   for(const entry of batch){
    const [id,time]=feet?[entry,null]:entry
    const file=resolve(dir,id+'.webm')
    const sha256=createHash('sha256').update(await readFile(resolve(dir,id+'.mp4'))).digest('hex')
    if(used.has(id)||hashes.has(sha256))throw Error('Duplicate '+id)
    await page.setInputFiles('input',file)
    const sample=await page.evaluate(async ({feet,time})=>{
     const {extract}=await import('/src/motion/extract.ts')
     const {footPose,plant}=await import('/src/motion/feet.ts')
     const v=document.querySelector('video')
     const url=URL.createObjectURL(document.querySelector('input').files[0])
     v.src=url
     try{
      await new Promise((r,e)=>{v.onloadeddata=r;v.onerror=e})
      const anchor=time??Math.min(.5,v.duration/2)
      const frames=await extract(v,anchor,false,undefined,feet?footPose:undefined)
      if(!feet)return frames.length>=6&&frames.some(f=>Math.abs(f.t)<.09)?{rows:frames,time}:null
      const stance=plant(frames)
      return stance?{rows:stance.rows,time:+(anchor+stance.peak).toFixed(4)}:null
     }finally{URL.revokeObjectURL(url)}
    },{feet,time})
    if(!sample){console.log('skip',id);continue}
    used.add(id);hashes.add(sha256)
    const frames=sample.rows.length
    report.push({action,id,time:sample.time,frames,sha256})
    const total=sample.rows.reduce((s,f)=>s+f.weight,0)
    rows.push(...sample.rows.map(f=>({...f,weight:f.weight*20/total})))
   }
   console.log(action,report.filter(r=>r.action===action).length,rows.length)
   tracks[action]=await page.evaluate(async frames=>(await import('/src/motion/fit.ts')).fit(frames),rows)
  }
  if(report.length<20)throw Error('Less than twenty eligible '+(feet?'movement':'stroke')+' samples')
  files['docs/evidence/outdoors/'+(feet?'footwork':'motion')+'-fit.json']=JSON.stringify(report,null,2)
  files['src/motion/'+(feet?'footwork':'strokes')+'.json']=JSON.stringify(tracks)
 }
 for(const [path,data] of Object.entries(files))await writeFile(path,data+'\n')
}finally{await browser.close()}


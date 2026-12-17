import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const out='docs/evidence/outdoors/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1120,height:675}})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-500))})
await page.addInitScript(()=>{
 window.calls=0
 for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
 const original=WebGL2RenderingContext.prototype[name]
 WebGL2RenderingContext.prototype[name]=function(...args){window.calls++;return original.apply(this,args)}
 }
})
await page.goto('http://127.0.0.1:5173')
for(const value of process.argv.slice(2)){
 if(value!=='base')await page.selectOption('#world',value)
 await page.waitForTimeout(4200)
 const result=await page.evaluate(async()=>{
 const start=performance.now(),calls=window.calls
 let frames=0
 do{await new Promise(requestAnimationFrame);frames++}while(performance.now()-start<1200)
 const ms=(performance.now()-start)/frames
 return {ms,fps:1000/ms,calls:(window.calls-calls)/frames}
 })
 console.log(value,result)
 await writeFile(out+value+'.json',JSON.stringify(result))
 await page.screenshot({path:out+value+'.jpg',quality:88})
}
}finally{await browser.close()}

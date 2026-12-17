import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:960,height:600}})
 await page.addInitScript(()=>{
   const live={Buffer:0,Texture:0,Program:0,Worker:0,AudioContext:0}
   window.resources=live
   for(const key of ['Buffer','Texture','Program']){
     const prototype=WebGL2RenderingContext.prototype
     const set=new WeakSet()
     const create=prototype['create'+key],remove=prototype['delete'+key]
     prototype['create'+key]=function(...args){
       const object=create.apply(this,args)
       if(object){set.add(object);live[key]++}
       return object
     }
     prototype['delete'+key]=function(object){
       if(set.delete(object))live[key]--
       return remove.call(this,object)
     }
   }
   window.Worker=class extends Worker{
     constructor(...args){super(...args);live.Worker++}
     terminate(){live.Worker--;super.terminate()}
   }
   window.AudioContext=class extends AudioContext{
     constructor(...args){super(...args);live.AudioContext++}
   }
 })
 await page.goto('http://127.0.0.1:5173/')
 await page.click('#quick')
 await page.keyboard.press('Escape')
 const rows=[]
 for(let i=0;i<12;i++){
   const selection=i%2===0?4:0
   await page.selectOption('#world',String(selection))
   await page.waitForTimeout(i<2?3500:450)
   rows.push({selection,...await page.evaluate(()=>window.resources)})
 }
 console.table(rows)
 await writeFile('docs/evidence/outdoors/resources.json',JSON.stringify(rows,null,2))
}finally{await browser.close()}

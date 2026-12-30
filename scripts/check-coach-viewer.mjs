// Lifecycle check. Run after npm run build, optionally pass minutes for 72 visits.
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {setTimeout as wait} from 'node:timers/promises'
const minutes=Number(process.argv[2]??0)
assert(Number.isFinite(minutes)&&minutes>=0)
const server=await preview({preview:{host:'127.0.0.1',port:4197,strictPort:true}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const problems=[]
 page.on('pageerror',e=>problems.push(e.message))
 page.on('console',m=>{if(/Too many active WebGL contexts|GL_OUT_OF_MEMORY/i.test(m.text()))problems.push(m.text())})
 page.on('request',r=>{
  if(r.method()!=='GET'||!/^(http:\/\/127\.0\.0\.1:4197\/|blob:|data:)/.test(r.url()))problems.push('unexpected traffic')
 })
 await page.goto('http://127.0.0.1:4197/')
 await page.selectOption('#quality','1',{force:true})
 const since=Date.now()
 let visits=0
 for(const mobile of [false,true]){
  await page.setViewportSize(mobile?{width:375,height:780}:{width:1366,height:820})
  for(const hand of ['right','left']){
   await page.selectOption('#hand',hand,{force:true})
   for(const slot of [0,1,2])for(const shot of ['clear','smash','lift','drop','drive','serve']){
    await wait(Math.max(0,since+60000*minutes*visits/71-Date.now()))
    await page.click('#openLab')
    if(!visits)await page.click('#enableCoach')
    await page.click('[data-lab="memory"]')
    await page.selectOption('#labSlot',String(slot))
    assert.match(await page.innerText('#labIdentity'),new RegExp('Người '+(slot+1)+' .*'+(hand==='left'?'trái':'phải')))
    await page.click('[data-lab="labModel"]')
    await page.selectOption('#modelShot',shot)
    await page.locator('#modelStatus').filter({hasText:'Kéo thanh'}).waitFor({timeout:12000})
    await page.click('#playModel')
    await page.waitForFunction(()=>document.querySelector('#playModel').textContent==='Phát chậm',{},{timeout:10000})
    assert.equal(await page.inputValue('#modelPhase'),'490')
    await page.click('#modelImpact')
    assert.equal(await page.inputValue('#modelPhase'),'0')
    assert(await page.locator('#modelCanvas').evaluate(canvas=>{
     const gl=canvas.getContext('webgl2')
     if(!gl||gl.isContextLost()||!canvas.clientWidth)return false
     const lab=document.querySelector('#lab')
     return lab.scrollWidth<=lab.clientWidth+1
    }))
    const retired=await page.locator('#modelCanvas').elementHandle()
    await page.click('[data-lab="review"]')
    assert(await page.isVisible('#motionScope'))
    await page.click('[data-lab="studio"]')
    assert.equal(await page.inputValue('#skillName'),'')
    await page.fill('#skillName','Draft '+visits)
    await page.selectOption('#skillKind',shot==='serve'?'block':shot)
    assert(await page.isDisabled('#saveSkill'))
    assert(await page.locator('#studio').evaluate(s=>s.scrollWidth<=s.clientWidth+1))
    if(visits%2)await page.keyboard.press('Escape')
    else await page.click('#closeLab')
    await page.locator('#lab').waitFor({state:'hidden',timeout:4000})
    await page.waitForFunction(canvas=>!canvas.isConnected,retired,{timeout:4000})
    await retired.dispose()
    assert.deepEqual(problems,[])
    visits++
    if(visits%6===0){
     const info=await page.evaluate(()=>({
      canvases:document.querySelectorAll('canvas').length,
      dom:document.querySelectorAll('*').length,
      data:Object.keys(localStorage).filter(k=>k.startsWith('sm.coach.')).sort()
     }))
     assert.deepEqual(info.data,['sm.coach.1.on','sm.coach.1.slot'])
     console.log(JSON.stringify({visits,mobile,hand,slot,seconds:Math.round((Date.now()-since)/1000),...info}))
    }
   }
  }
 }
 assert.equal(visits,72)
}finally{await browser.close();await server.close()}

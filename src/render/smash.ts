import * as T from 'three'
import type { Drill } from '../sim/drill'

const neutral={rate:1,zoom:1,shake:0,burst:0}
export function impactCue(game:Drill|undefined,amount:number,reduced:boolean){
 const hit=game?.lastContact
 if(!game||hit?.shot!=='smash'||reduced||!amount||game.phase!=='return')return neutral
 const t=game.time-hit.at
 if(t<0||t>=.28)return neutral
 // Time is measured on the simulation clock. Never slow the approach to contact.
 const tail=Math.max(0,1-t/.28)
 const lift=1-Math.exp(-70*(t+.009))
 return {
  rate:1-.55*amount*Math.min(1,Math.max(0,(.075-t)/.04)),
  zoom:1+.065*amount*lift*tail*tail,
  shake:amount*Math.cos(t*84)*Math.exp(-21*t)*Math.max(0,1-t/.17),
  burst:amount*Math.max(0,1-t/.145)**2,
 }
}

// One small camera-facing flash in world space. Reuse its texture on every hit.
export function makeFlash(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')!
 c.translate(128,128)
 const glow=c.createRadialGradient(0,0,2,0,0,116)
 glow.addColorStop(0,'#ffffff')
 glow.addColorStop(.13,'#fff3bcd9')
 glow.addColorStop(.4,'#ffba5147')
 glow.addColorStop(1,'#ef9f2000')
 c.fillStyle=glow
 c.fillRect(-128,-128,256,256)
 c.fillStyle='#fff5cecf'
 for(let i=0;i<13;i++){
  c.rotate(2*Math.PI/13)
  c.beginPath()
  c.moveTo(21,-2)
  c.lineTo(55+(i*43)%70,0)
  c.lineTo(21,2)
  c.fill()
 }
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 const flash=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,depthWrite:false}))
 flash.renderOrder=4
 return flash
}

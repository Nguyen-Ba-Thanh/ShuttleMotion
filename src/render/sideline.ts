import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {PlayerModel} from './athlete'

// Longitudinal, gently warped grain across each varnished slat.
function oak(){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=96
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#c58449';ctx.fillRect(0,0,512,96)
 for(let y=-3;y<100;y+=.55){
  ctx.strokeStyle=y%3<1?'#78391d48':'#ffd79540'
  ctx.lineWidth=.65
  ctx.beginPath()
  for(let x=0;x<=512;x+=4)ctx.lineTo(x,y+Math.sin(x/32+y*.08)+Math.sin(y*.19)*Math.exp(-(((x-335)/40)**2))*4)
  ctx.stroke()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,roughness:.56})
}
export class Sideline{
 readonly group=new T.Group()
 private deck=new T.Group()
 private visitors:PlayerModel[]=[]
 private cheerUntil=0
 private count=0
 private turn=0
 constructor(){
  const wood=oak(),iron=new T.MeshStandardMaterial({color:0x264145,roughness:.45,metalness:.6})
  const pins=new T.MeshStandardMaterial({color:0xffcd71,metalness:.55})
  const boards:T.BufferGeometry[]=[],braces:T.BufferGeometry[]=[],bolts:T.BufferGeometry[]=[],dock:T.BufferGeometry[]=[]
  function plank(parts:T.BufferGeometry[],w:number,h:number,d:number,x:number,y:number,z:number,angle=0){
   parts.push(new RoundedBoxGeometry(w,h,d,2,.014).rotateX(angle).translate(x,y,z))
  }
  for(let i=0;i<5;i++)plank(boards,2.52,.054,.094,0,.434,.195-i*.105)
  for(let i=0;i<3;i++)plank(boards,2.52,.11,.05,0,.628+.127*i,.224+.018*i,-.14)
  for(const x of [-1.08,1.08]){
   for(const z of [-.17,.17])plank(braces,.073,.415,.063,x,.207,z)
   plank(braces,.08,.06,.57,x,.38,0)
   plank(braces,.068,.64,.052,x,.625,.277,-.14)
   plank(braces,.048,.25,.048,x,.531,-.166)
   plank(boards,.082,.044,.46,x,.67,.008)
   for(let i=0;i<3;i++)bolts.push(new T.SphereGeometry(.014,8,6).translate(x,.628+.127*i,.198+.018*i))
  }
  plank(braces,2.22,.068,.066,0,.16,.164)
  for(let i=0;i<9;i++)plank(dock,2.95,.092,.166,0,-.046,-.88+i*.175)
  for(const x of [-1.12,1.12])plank(dock,.14,.35,1.6,x,-.237,-.17)
  function build(parent:T.Group,parts:T.BufferGeometry[],material:T.Material){
   const mesh=new T.Mesh(mergeGeometries(parts),material)
   mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh)
   parts.forEach(g=>g.dispose())
  }
  build(this.group,boards,wood);build(this.group,braces,iron);build(this.group,bolts,pins)
  build(this.deck,dock,wood)
  this.group.add(this.deck)
  this.group.rotation.y=-Math.PI/2
  this.group.position.set(-4.16,0,2.13)
 }
 update(count:number,cheer:boolean){
  this.count=Math.min(3,count)
  if(cheer)this.cheerUntil=performance.now()/1000+1.35
  while(this.visitors.length<this.count){
   const i=this.visitors.length
   const person=new PlayerModel([0xff835b,0x83aeff,0x42dfab][i])
   person.group.position.x=[0,.72,-.72][i]
   this.group.add(person.group)
   this.visitors.push(person)
  }
  this.visitors.forEach((v,i)=>v.group.visible=i<this.count)
 }
 animate(t:number,world:number,z:number,reduced:boolean){
  this.deck.visible=world===4
  this.group.position.y=world===4?.19:world===5?-.055:0
  this.turn+=.085*(Math.atan2(2.13-z,4)-this.turn)
  for(let i=0;i<this.count;i++){
   const clap=reduced?0:T.MathUtils.clamp((this.cheerUntil-t)*5,0,1)
   this.visitors[i].seated(reduced?0:t+i*1.31,clap,reduced?.3:this.turn)
  }
 }
}

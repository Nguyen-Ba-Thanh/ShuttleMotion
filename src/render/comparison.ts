import {customStyle,type Technique} from '../coach/technique'
import * as T from 'three'
import {PlayerModel} from './athlete'
import {racket,type Shot} from '../sim/drill'
import {strokeRotation,gripLength,mountedFace} from './strokeGrip'
import {offset} from '../coach/retarget'
import {styleAt,type Profile,type Variant} from '../coach/profile'

// The court is paused while the viewer is open. Both halves use one model,
// one WebGL context, the same pose solver and the same clock.
export class Comparison {
 private renderer:T.WebGLRenderer
 private scene=new T.Scene()
 private player=new PlayerModel(0x42dfab)
 private camera=new T.OrthographicCamera(-1.6,1.6,1.6,-1.6,.05,20)
 private color=0x42dfab
 constructor(canvas:HTMLCanvasElement,private bat:T.Group){
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  this.renderer.setClearColor(0x000000,0)
  this.renderer.autoClear=false
  const edgePixels=window.innerWidth<740?340:500
  this.renderer.setSize(2*edgePixels,edgePixels,false)
  const key=new T.DirectionalLight(0xffebc9,2.38)
  key.position.set(3,5,-4)
  const edge=new T.DirectionalLight(0x99caff,1.55)
  edge.position.set(-3,2,3)
  const floor=new T.GridHelper(8,16,0x638d94,0x345963)
  floor.material.transparent=true;floor.material.opacity=.46
  const shade=new T.Mesh(new T.CircleGeometry(.51,60),new T.MeshBasicMaterial({color:0x00131a,transparent:true,opacity:.52}))
  shade.rotation.x=-Math.PI/2;shade.position.y=.004;shade.scale.y=.67
  this.scene.add(this.player.group,this.bat,key,edge,new T.HemisphereLight(0xeaffff,0x74a4b2,1.8),floor,shade)
 }
 dispose(){
  const canvas=this.renderer.domElement
  // Retire only this viewer's GL context. The court shares the racket geometry.
  this.renderer.dispose()
  this.renderer.forceContextLoss()
  canvas.replaceWith(canvas.cloneNode(false))
 }
 draw(shot:Shot,t:number,hand:number,angle:number,color:number,p:Profile,skill?:Variant,custom?:Technique){
  if(this.color!==color){this.color=color;this.player.color(color)}
  const camera=this.camera
  camera.position.set(5*Math.sin(angle),1.72,-5*Math.cos(angle))
  camera.lookAt(0,1.27,0)
  const touch=custom?.kind==='block'?.95:undefined
  const point=racket({x:0,y:0,z:0},shot,t,hand,undefined,undefined,touch)
  const socket=new T.Vector3(point.x,point.y,point.z)
  const q=strokeRotation(shot,t,hand,0,0,touch)
  const target=new T.Vector3(0,-gripLength,0).applyQuaternion(q).add(socket)
  this.renderer.clear()
  for(const side of [0,1]){
   const style=side?custom?customStyle(custom.motion,t):offset(shot,t,skill,styleAt(p,shot,t)):undefined
   this.player.pose(1+t,0,0,hand,false,target,shot,t,0,0,undefined,0,undefined,0,0,style,touch)
   const palm=this.player.grip(hand)
   this.bat.quaternion.copy(q)
   this.bat.position.copy(mountedFace(this.bat.quaternion,socket,palm,t))
   const h=this.renderer.domElement.height
   this.renderer.setViewport(side*h,0,h,h)
   this.renderer.render(this.scene,camera)
  }
 }
}

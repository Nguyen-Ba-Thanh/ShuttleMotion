import * as T from 'three'
import {forecast} from '../sim/forecast'
import {step,type Flight,type Vec} from '../sim/court'

const gold=0xffc464
function ring(r:number,w:number,color:number){
 const mesh=new T.Mesh(new T.RingGeometry(r-w,r,60),new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false}))
 mesh.rotation.x=-Math.PI/2
 return mesh
}

export class FlightGuide extends T.Group{
 private flight?:Flight
 highPoint=0
 private first=0
 private arc=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({color:0xffefaf,toneMapped:false}),244)
 private base=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:gold,toneMapped:false,transparent:true,opacity:.66}),244)
 private landing=ring(.22,.026,gold)
 private core=ring(.066,.066,gold)
 private points:Vec[]=[]
 private stamp=new T.Matrix4()
 constructor(){
  super()
  this.arc.frustumCulled=this.base.frustumCulled=false
  this.add(this.arc,this.base,this.landing,this.core)
 }
 update(flight:Flight|undefined,time:number,draw=true){
  this.visible=!!flight&&draw
  if(!flight){this.flight=undefined;this.highPoint=0;return}
  if(this.flight!==flight){
   const {points,end}=forecast(flight)
   this.flight=flight
   this.first=time
   this.points=points
   this.highPoint=Math.max(...points.map(p=>p.y))
   this.core.visible=this.landing.visible=!!end&&end!=='net'
   const last=points.at(-1)!
   this.landing.position.set(last.x,.022,last.z)
   this.core.position.copy(this.landing.position)
   this.landing.material.color.setHex(end==='out'?0xff7351:gold)
  }
  if(!draw)return
  // Stable time spacing conveys speed. Keep the tail fixed as the shuttle approaches.
  const start=Math.round((time-this.first)/step)
  let n=0
  for(let i=this.points.length-2;i>start+2;i-=3){
   const p=this.points[i]
   const radius=.017+Math.max(0,4-p.z)*.0014
   this.arc.setMatrixAt(n,this.stamp.makeScale(radius,radius,radius).setPosition(p.x,p.y,p.z))
   this.base.setMatrixAt(n,this.stamp.makeScale(.016,.005,.035).setPosition(p.x,.017,p.z))
   n++
  }
  this.arc.count=this.base.count=n
  this.arc.instanceMatrix.needsUpdate=this.base.instanceMatrix.needsUpdate=true
 }
}

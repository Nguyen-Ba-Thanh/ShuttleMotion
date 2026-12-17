import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const V=T.Vector3

// The near bank rises above the valley, leaving an opening under the far mountains.
export function ridge(index:number,random:()=>number){
 const ground=new T.PlaneGeometry(56,21,86,28)
 ground.rotateX(-Math.PI/2)
 const p=ground.attributes.position
 const colors=new Float32Array(p.count*3)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),edge=Math.min(1,Math.abs(x)/11)
  const y=1.3*Math.sin(x*.42+z*.21)+.55*Math.cos(x*.9-z*.56)+.42*random()
  p.setY(i,-.64+(10.5-z)*.023*(y+1.15*edge))
  new T.Color([0x233e2a,0x283e2c,0x594029,0x94aab5][index]).multiplyScalar(.58+random()*.29).toArray(colors,i*3)
 }
 ground.setAttribute('color',new T.BufferAttribute(colors,3))
 ground.computeVertexNormals()
 const bank=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true}))
 bank.position.z=-19
 // A branching silhouette, baked once for the distant treeline.
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=512
 const c=canvas.getContext('2d')!
 const twig=(x:number,y:number,extent:number,rise:number,depth:number)=>{
  c.strokeStyle=depth>1?'#61796b':'#d5eed6'
  c.lineWidth=.7+depth*.78
  c.beginPath();c.moveTo(x,y);c.lineTo(x+extent,y+rise);c.stroke()
  if(!depth)return
  for(let i=0;i<5;i++){
   const t=.18+i*.18
   twig(x+extent*t,y+rise*t,extent*(.09+.21*random()),rise*.28+random()*29-16,depth-1)
  }
 }
 c.fillStyle='#496351';c.fillRect(126,10,5,490)
 for(let i=0;i<114;i++){
  const h=i*4.14+6
  twig(128,h,(i%2?-1:1)*(3+h*.188)*(.55+.72*random()),-12+h*.058,2)
 }
 const atlas=new T.CanvasTexture(canvas)
 atlas.colorSpace=T.SRGBColorSpace
 const trees=new T.InstancedMesh(new T.PlaneGeometry(2.15,3.22),new T.MeshLambertMaterial({map:atlas,alphaTest:.29,side:T.DoubleSide}),340)
 const pose=new T.Object3D()
 for(let i=0;i<trees.count;i++){
  const x=(random()-.5)*42
  const size=.37+random()*.6
  const h=(.24+Math.min(.7,Math.abs(x)/15))*(.62+size)
  pose.position.set(x,-.46+h*.73,1.6+random()*7.1)
  pose.scale.set(size*1.04,h*.58,size)
  pose.rotation.y=random()*.9-.45;pose.updateMatrix()
  trees.setMatrixAt(i,pose.matrix)
  const col=[0x406634,0x345936,0x805427,0x608598][index]
  trees.setColorAt(i,new T.Color(col).multiplyScalar(.54+random()*.73))
 }
 bank.add(trees)
 return bank
}

// Separate pinnae and veins along a curved frond. One draw for all fern clumps.
export function ferns(index:number,rand:()=>number){
 const parts:T.BufferGeometry[]=[]
 for(let k=0;k<7;k++){
  const theta=k*2.4,reach=.34+.31*rand(),height=.23+.34*rand()
  const at=(a:number)=>new V(0,Math.sin(a*2.17)*height,reach*a)
  const curve=new T.CatmullRomCurve3(Array.from({length:7},(_,i)=>at(i/6)))
  parts.push(new T.TubeGeometry(curve,9,.005,3).rotateY(theta))
  for(let j=1;j<=9;j++)for(const s of [-1,1]){
   const t=j/10
   const leaf=new T.PlaneGeometry(.18,.062,2,1)
   const p=leaf.attributes.position
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)/.18+.5,y=p.getY(i),b=at(t)
    p.setXYZ(i,s*.136*x*(1-t*.69),b.y+.028*Math.sin(x*Math.PI)+y*.43,b.z+x*.093+y*(1-Math.abs(x-.5)*1.84))
   }
   leaf.computeVertexNormals()
   parts.push(leaf.rotateY(theta))
  }
 }
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 const leaves=new T.InstancedMesh(mergeGeometries(parts),mat,76)
 const m=new T.Object3D()
 for(let i=0;i<leaves.count;i++){
  m.position.set((i%2?1:-1)*(4.39+rand()*1.54),-.09,5-rand()*15)
  m.scale.setScalar(.65+rand()*.99)
  m.rotation.y=rand()*6;m.updateMatrix()
  leaves.setMatrixAt(i,m.matrix)
  leaves.setColorAt(i,new T.Color([0x6fa230,0x307c36,0xa97427,0xe2f4ff][index]).multiplyScalar(.54+rand()*.53))
 }
 leaves.receiveShadow=true
 return leaves
}

export function blossomSprays(index:number,rand:()=>number){
 const petals:T.BufferGeometry[]=[]
 for(let i=0;i<5;i++){
  const petal=new T.SphereGeometry(1,6,4)
  petals.push(petal.scale(.043,.011,.034).rotateZ(.27).translate(.037,.012,0).rotateY(i*Math.PI*.4))
 }
 const blooms=new T.InstancedMesh(mergeGeometries(petals),new T.MeshLambertMaterial(),index===0?1350:640)
 const dummy=new T.Object3D()
 for(let i=0;i<blooms.count;i++){
  const side=i%2?1:-1
  const patch=Math.floor(i/45)
  const z=-9+(patch*2.73)%13.6
  const angle=rand()*Math.PI*2,radius=rand()*.69
  dummy.position.set(side*(5.12+.45*Math.sin(patch)+Math.sin(angle)*radius),.35+.26*Math.sin(patch*3)+.32*(1-radius)+.12*rand(),z+Math.cos(angle)*radius)
  dummy.rotation.set(rand()*2,rand()*6,rand()*1.6-.8)
  dummy.scale.setScalar(.39+rand()*.61)
  dummy.updateMatrix();blooms.setMatrixAt(i,dummy.matrix)
  blooms.setColorAt(i,new T.Color(index===0?i%3?0xe87594:0xffefe5:index===1?0xffe7a5:0xfdb352))
 }
 return blooms
}

export function swallows(){
 const wings=new T.InstancedMesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([
  -.11,0,0, .14,.035,.34, .16,0,0, .16,0,0, .14,.035,.34, -.26,-.02,.81,
  -.11,0,0, .16,0,0, -.36,0,.13, -.11,0,0, .14,.035,.34, -.26,-.02,.81
 ],3)),new T.MeshBasicMaterial({color:0x223038,side:T.DoubleSide}),14)
 wings.frustumCulled=false
 const pose=new T.Object3D()
 return {wings,move(t:number){
  for(let n=0;n<7;n++){
   pose.position.set((t*2.3+9+n*1.14)%64-32,7.16+Math.sin(t*.64+n*.8)*.74+n*.22,-17-Math.abs(n-3)*1.6)
   for(let j=0;j<2;j++){
    pose.scale.set(.83,.83,j?.83:-.83)
    pose.rotation.x=(j?1:-1)*(.37+.55*Math.sin(t*5+n)*Math.max(0,Math.sin(t*.8+n)))
    pose.updateMatrix();wings.setMatrixAt(n*2+j,pose.matrix)
   }
  }
  wings.instanceMatrix.needsUpdate=true
 }}
}

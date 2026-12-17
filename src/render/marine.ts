import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3
type Point=[number,number,number]
function surface(n:number,m:number,f:(u:number,v:number)=>T.Vector3){
 const p=[],uv=[],indices=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  p.push(...f(i/n,j/m).toArray());uv.push(i/n,j/m)
  const a=j*(n+1)+i
  if(i*j)indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
// Bake small surfaces into a single colored mesh per assembly.
function atelier(root:T.Group){
 const parts:T.BufferGeometry[]=[]
 function add(g:T.BufferGeometry,color:number){
  const c=new T.Color(color)
  const data=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<data.length;i+=3)c.toArray(data,i)
  g.setAttribute('color',new T.BufferAttribute(data,3))
  parts.push(g)
 }
 function line(path:Point[],r:number,col:number){
  const curve=new T.CatmullRomCurve3(path.map(p=>new V(...p)))
  add(new T.TubeGeometry(curve,path.length*3,r,6),col)
 }
 function panel(x:number,y:number,z:number,w:number,h:number,d:number,col:number){
  add(new T.BoxGeometry(w,h,d).translate(x,y,z),col)
 }
 function finish(){
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.63,side:T.DoubleSide}))
  root.add(mesh)
  for(const g of parts)g.dispose()
 }
 return {add,line,panel,finish}
}

export function cutter(){
 const boat=new T.Group()
 const {add,line,panel,finish}=atelier(boat)
 const wood=0xa66231,ivory=0xfff3d6,navy=0x0e2940,rope=0x514437,red=0xb44129
 const width=(u:number)=>.64*Math.sin(Math.PI*(u*.78+.22))**.8
 const sheer=(u:number)=>.38+.19*u**3+.08*(1-u)**4
 const hull=(u:number,v:number,s:number)=>new V(4.85*(u-.5)-.34*(1-v)*u,
   -.43+v*(.43+sheer(u)),s*width(u)*Math.sin(v*1.43))
 for(const side of [-1,1]){
  for(const [lo,hi,color] of [[0,.46,red],[.46,.54,ivory],[.54,.86,navy],[.86,.9,0xe5ad60],[.9,1,navy]]){
   add(surface(40,3,(u,v)=>hull(u,lo+(hi-lo)*v,side)),color)
  }
  for(const offset of [0,.22]){
   const points:Point[]=[]
   for(let i=0;i<=12;i++){
    const rim=hull(i/12,1,side)
    points.push([rim.x,rim.y+offset,rim.z])
    if(!offset&&i%2===0)line([rim.toArray(),[rim.x,rim.y+.22,rim.z]],.011,ivory)
   }
   line(points,offset?.007:.032,offset?rope:ivory)
  }
  for(let j=0;j<4;j++){
   panel(-.75+j*.39,.666,side*.44,.32,.146,.032,navy)
   panel(-.75+j*.39,.71,side*.46,.284,.024,.016,0x6ab8cc)
  }
  for(const x of [-2.16,-.85,.93,2.36]){
   line([[.15,4.94,0],[x,sheer(x/4.85+.5)+.06,side*(Math.abs(x)>2?.09:.52)]],.008,rope)
  }
 }
 add(surface(40,12,(u,v)=>new V((u-.5)*4.85,sheer(u),width(u)*(2*v-1))),wood)
 add(surface(8,8,(u,v)=>hull(0,v,2*u-1)),navy)
 panel(-.16,.55,0,1.81,.42,.86,ivory)
 panel(-.16,.79,0,1.93,.074,.97,wood)
 panel(-.15,.84,0,1.84,.055,.92,ivory)
 line([[.15,.6,0],[.15,5.19,0]],.036,wood)
 line([[-2.03,1.23,0],[.16,1.23,0]],.03,wood)
 line([[.16,2.94,-.73],[.16,2.94,.73]],.02,ivory)
 for(const s of [-1,1]){
  // Curved sailcloth panels with separate seams and reef bands.
  const sail=(u:number,v:number)=>new V(.15+s*(.07+u*(s<0?2.1:2.03))*(1-v),
    (s<0?1.28:.86)+v*(s<0?3.67:3.94)+u*(1-v)*.08,
    (.38*Math.sin(Math.PI*u)+u*.18)*(1-v))
  const bands=[0,.06,.12,.22,.42,.62,.82,.96,1]
  for(let i=1;i<bands.length;i++){
   const a=bands[i-1],b=bands[i]
   add(surface(14,4,(u,v)=>sail(u,a+(b-a)*v)),i===2?red:i===3||i===8?navy:ivory)
   line(Array.from({length:7},(_,j)=>sail(j/6,a).toArray()),.006,0xd3b48b)
  }
 }
 add(surface(8,1,(u,v)=>new V(.15-u*.89,5.19-.28*v*(1-u)-u*.12,.11*Math.sin(7*u))),red)
 finish()
 return boat
}

export function mackerel(){
 const fish=new T.Group()
 const {add,line,finish}=atelier(fish)
 const fin=0x234c60
 const cross=(u:number,v:number)=>{
  const taper=Math.sin(Math.PI*u)**.58*(.36+.85*u)
  return new V(1.05*u-.46,.177*taper*Math.cos(v*Math.PI*2),.109*taper*Math.sin(v*Math.PI*2))
 }
 const body=surface(64,32,cross)
 const data=new Float32Array(body.attributes.position.count*3)
 for(let i=0;i<data.length/3;i++){
  const u=body.attributes.uv.getX(i),v=body.attributes.uv.getY(i)
  const y=Math.cos(2*Math.PI*v)
  const scale=.89+.09*Math.sin(u*240+Math.cos(65*v))+.04*Math.cos(180*v)
  const stripe=Math.sin(89*u+2*Math.cos(18*v))
  const tone=new T.Color(y>.27?stripe>.25?0x143746:0x397982:y>-.14?0x86bcc3:0xe6f2eb)
  tone.multiplyScalar(scale).toArray(data,3*i)
 }
 body.setAttribute('color',new T.BufferAttribute(data,3))
 const skin=new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.28,side:T.DoubleSide}))
 fish.add(skin)
 for(const s of [-1,1]){
  for(const [r,col] of [[.029,0xf7da81],[.02,0x091520],[.006,0xffffff]]){
   add(new T.SphereGeometry(r,14,9).translate(.458,.024,.097*s+(r<.029?.011*s:0)+(r<.01?.016*s:0)),col)
  }
  line([[.33,.11,s*.04],[.28,.02,s*.117],[.33,-.11,s*.058]],.006,fin)
  line([[.58,-.027,0],[.53,-.042,s*.065],[.49,-.043,s*.08]],.005,fin)
  add(surface(9,2,(u,v)=>new V(.27-.23*u,.01-.069*u-.076*v*(1-u),s*(.097+.125*u))),fin)
  add(surface(9,2,(u,v)=>new V(.18-.22*u,.134*s+s*.117*u*(1-v),.015*v)),fin)
 }
 finish()
 const tail=new T.Group()
 for(const s of [-1,1]){
  tail.add(new T.Mesh(surface(12,3,(u,v)=>new V(-u*.23-.094*v*(1-u),s*(.21*u+.048*v*(1-u)),.023*Math.sin(4*u))),
   new T.MeshStandardMaterial({color:fin,side:T.DoubleSide})))
 }
 tail.position.x=-.39
 fish.add(tail)
 return {fish,tail}
}

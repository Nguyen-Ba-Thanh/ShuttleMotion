import * as T from 'three'

// Distant ridges are projected by viewing direction. Close foliage and the
// timber deck remain in world space so their parallax follows the camera.
export class Landscape extends T.Mesh<T.SphereGeometry,T.ShaderMaterial>{
 private images=new Map<number,T.Texture>()
 private requested=-1
 constructor(){
  super(new T.SphereGeometry(64,40,22),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{image:{value:null},dusk:{value:0},sea:{value:0}},
   vertexShader:`varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
   }`,
   fragmentShader:`varying vec3 ray;
   uniform sampler2D image;
   uniform float dusk,sea;
   void main(){
    vec3 dir=normalize(ray);
    vec2 coord=vec2(.5+atan(dir.x,-dir.z)*.54,mix(.33,.25,sea)+atan(dir.y,-dir.z)*1.54);
    vec3 sky=texture2D(image,clamp(coord,.001,.999)).rgb;
    float glow=exp(-length((coord-vec2(.79,.73))*vec2(4.,2.)));
    sky=mix(sky,sky*vec3(1.28,.61,.37)+vec3(.35,.077,.014)*glow,dusk);
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
  }))
  this.renderOrder=-20
  this.frustumCulled=false
 }
 select(id:number){
  this.requested=id
  const set=(texture:T.Texture)=>{
   if(this.requested!==id)return
   this.material.uniforms.image.value=texture
   this.material.uniforms.sea.value=id===4?1:0
   this.visible=true
  }
  const cached=this.images.get(id)
  if(cached){
   if(cached.image)set(cached)
   return
  }
  if(!this.material.uniforms.image.value)this.visible=false
  const image=new T.TextureLoader().load(import.meta.env.BASE_URL+'views/'+id+'.jpg',set,undefined,()=>this.images.delete(id))
  image.colorSpace=T.SRGBColorSpace
  this.images.set(id,image)
 }
}

export function canvasTexture(width:number,height:number,paint:(ctx:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 paint(canvas.getContext('2d')!)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 return texture
}

export function dressCourt(mat:T.Mesh){
 const surface=canvasTexture(1024,2048,c=>{
  c.fillStyle='#135c56';c.fillRect(0,0,1024,2048)
  c.fillStyle='#197566';c.fillRect(101,133,822,1782)
  c.fillStyle='#146659';c.fillRect(101,760,822,528)
  const edge=c.createRadialGradient(512,1000,100,512,1000,1120)
  edge.addColorStop(0,'#88cfb61a');edge.addColorStop(1,'#021e29a8')
  c.fillStyle=edge;c.fillRect(0,0,1024,2048)
  let noise=123
  for(let y=0;y<2048;y+=3){
   c.fillStyle='#ffffff0b';c.fillRect(0,y,1024,1)
   for(let x=0;x<1024;x+=4){
    noise=(Math.imul(noise,1664525)+1013904223)>>>0
    c.fillStyle=noise&256?'#031e252b':'#ecfff623'
    c.fillRect(x,y,2,2)
   }
  }
  c.fillStyle='#f2f4dd99'
  c.font='italic bold 22px Arial';c.textAlign='center'
  c.fillText('SHUTTLE   /   MOTION',512,90)
  c.fillText('SHUTTLE   /   MOTION',512,1988)
 })
 const material=mat.material as T.MeshStandardMaterial
 material.color.setHex(0xffffff)
 material.map=surface;material.roughness=.64
 material.bumpMap=surface;material.bumpScale=.002
 const deck=new T.Group()
 const wood=canvasTexture(512,128,c=>{
  c.fillStyle='#80533b';c.fillRect(0,0,512,128)
  for(let i=0;i<360;i++){
   c.fillStyle=i%2?'#38221535':'#deb17b31'
   c.fillRect((i*341)%512,(i*37)%128,60+i%97,1)
  }
 })
 const boards=new T.InstancedMesh(new T.BoxGeometry(9.45,.15,.228),new T.MeshStandardMaterial({map:wood,roughness:.72}),74)
 for(let i=0;i<74;i++){
  boards.setMatrixAt(i,new T.Matrix4().makeTranslation(0,-.109,(i-36.5)*.234))
  boards.setColorAt(i,new T.Color().setScalar(.65+.22*Math.sin(i*29)))
 }
 boards.receiveShadow=true
 deck.add(boards)
 return deck
}

export function flake(index:number){
 return canvasTexture(64,64,c=>{
  c.translate(32,32)
  c.fillStyle='#fff'
  c.beginPath()
  if(index===3||index===1)c.arc(0,0,21,0,Math.PI*2)
  else if(index===2){
   for(let i=0;i<14;i++){
    const a=i*Math.PI/7,r=i%2?11:30
    c.lineTo(r*Math.sin(a),r*Math.cos(a))
   }
  }else{
   c.moveTo(0,29);c.bezierCurveTo(-38,-7,-18,-36,0,-19)
   c.bezierCurveTo(19,-36,38,-7,0,29)
  }
  c.fill()
 })
}

export function undergrowth(index:number,rand:()=>number){
 const map=canvasTexture(256,256,c=>{
  const tones=['#75ac47','#478730','#c38932','#b7c6cf']
  for(let i=0;i<95;i++){
   const x=rand()*250,y=rand()*181+18,tip=x+(rand()-.5)*79
   c.fillStyle=tones[index]
   c.globalAlpha=.56+rand()*.44
   c.beginPath();c.moveTo(x,256);c.quadraticCurveTo(x,y+40,tip,y)
   c.lineTo(x+4,256);c.fill()
  }
  c.globalAlpha=1
  if(index===3)return
  for(let i=0;i<19;i++){
   c.save();c.translate(rand()*240,20+rand()*160)
   c.strokeStyle='#557030';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(-7,250);c.stroke()
   c.fillStyle=index===2?'#fd9534':i%3===0?'#fff5e6':index===0?'#ff99b6':'#f6cc45'
   for(let p=0;p<5;p++){
    c.rotate(Math.PI*2/5);c.beginPath();c.ellipse(0,5,3.6,6,0,0,Math.PI*2);c.fill()
   }
   c.fillStyle='#ffbc32';c.beginPath();c.arc(0,0,3,0,Math.PI*2);c.fill()
   c.restore()
  }
 })
 const tufts=new T.InstancedMesh(new T.PlaneGeometry(1.05,.62),new T.MeshLambertMaterial({map,alphaTest:.36,side:T.DoubleSide}),900)
 const pose=new T.Object3D()
 for(let i=0;i<tufts.count;i++){
  const z=rand()*23-16
  const x=(i%2?1:-1)*(rand()*5+(z< -8.9?0:4.68))
  pose.scale.setScalar((.31+rand()*.73)*(index===3?.57:1))
  tufts.setColorAt(i,new T.Color().setScalar(.69+.26*Math.sin(z*1.77+x*.93)))
  pose.position.set(x,.27*pose.scale.y-.075,z)
  pose.rotation.y=rand()*Math.PI
  pose.updateMatrix();tufts.setMatrixAt(i,pose.matrix)
 }
 tufts.receiveShadow=true
 return tufts
}

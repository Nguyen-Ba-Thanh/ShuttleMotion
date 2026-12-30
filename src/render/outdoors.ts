import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {Landscape,dressCourt,flake,undergrowth} from './scenery'
import {cutter,mackerel} from './marine'
import {ridge,ferns,blossomSprays,swallows} from './grove'
import {Tree} from '@dgreenheck/ez-tree'
import type {Vec} from '../sim/court'

const palettes=[
 [0x638933,0xffb5cd,0xa1be50,0xffffff],
 [0x20612b,0x5b9625,0x91b738,0xffdb60],
 [0xcd4814,0xf6ac18,0xc77820,0xff7a17],
 [0x35534e,0xcedae4,0xf6fbff,0xffffff]
]
const V=T.Vector3
function randomSource(){
 let seed=219
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export class Outdoors{
 private mountains=new Landscape()
 private flock=swallows()
 private deck:T.Group
 private flowers?:T.InstancedMesh<T.PlaneGeometry,T.MeshLambertMaterial>
 private root=new T.Group()
 private trees:Tree[]=[]
 private bed=new T.Group()
 private particles=new T.BufferGeometry()
 private points=new T.Points(this.particles,new T.PointsMaterial({size:.045,transparent:true,opacity:.8}))
 private sun=new T.DirectionalLight()
 private sky=new T.HemisphereLight(0xfffaff,0x7b8757,1.1)
 private env=new Map<boolean,T.DataTexture>()
 private loaded=new Set<boolean>()
 private season=-1
 get venue(){return this.season}
 private clock=0
 private water=new T.Mesh(new T.PlaneGeometry(125,125,128,128),new T.ShaderMaterial({
 uniforms:{hull:{value:new T.Vector3()},horizon:{value:null},skyMap:{value:null},time:{value:0},wind:{value:.65},light:{value:1},rings:{value:Array.from({length:16},()=>new T.Vector4(0,0,-10,0))}},
 vertexShader:`varying vec3 pos;
 uniform float time;
 void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 float ocean=smoothstep(8.,20.,length(p.xz));
 p.y+=ocean*(.12*sin(p.x*.7+time)+.18*sin(p.z*.8+time*.7));
 pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying vec3 pos;
 uniform float time, light, wind;
 uniform vec3 hull;
 uniform sampler2D skyMap,horizon;
 uniform vec4 rings[16];
 float wave(vec2 p){
 vec2 q=vec2(p.x+.34*sin(p.y*2.17+time*.72),p.y+.27*cos(p.x*1.03-time*.29));
 float swell=sin(dot(q,vec2(2.19,3.63))+time*.85)+.68*cos(dot(q,vec2(1.12,-6.7))+time);
 float chop=sin(q.y*16.73+sin(q.x*5.2+time)-time*1.7)+.43*cos(dot(q,vec2(17.51,34.1))+time*2.74);
 return (swell+.53*chop)*(.48+wind);
 }
 void main(){
 vec2 p=pos.xz;
 float ripple=0.;vec2 slope=vec2(0.);
 for(int i=0;i<16;i++){
 vec4 r=rings[i];float age=time-r.z;
 if(age<1.8){
 float d=length(p-r.xy)-age*1.28;
 float a=r.w*exp(-abs(d)*7.)*(1.-age/1.8);
 ripple+=a*sin(d*32.);
 slope+=a*cos(d*32.)*(p-r.xy)/max(.01,length(p-r.xy));
 }}
 float w=wave(p);
 vec3 normal=normalize(vec3(.039*w+slope.x*.35,1.,.048*wave(p.yx*.74)+slope.y*.35));
 vec3 view=normalize(cameraPosition-pos);
 float facing=max(dot(normal,view),0.);
 vec3 reflection=reflect(-view,normal);
 float glow=pow(max(0.,dot(reflection,normalize(vec3(.34,.22,-1.)))),168.);
 float deep=smoothstep(5.,25.,length(p));
 vec3 color=mix(vec3(.008,.24,.21),vec3(.006,.102,.21),deep);
 color+=vec3(.026,.05,.046)*pow(1.-abs(sin(w*.85+wave(p*.53))),8.)*(1.-deep);
 vec2 uvSky=vec2(atan(reflection.z,reflection.x)*.15915494+.5-.334225,asin(clamp(reflection.y,0.,1.))*.31830988+.5);
 vec3 sky=mix(vec3(.55,.84,1.),min(texture2D(skyMap,uvSky).rgb,vec3(1.8)),.7);
 color=mix(color,sky,pow(1.-facing,3.)*.46);
 vec2 mirrored=vec2(.5+atan(reflection.x,-reflection.z)*.54,.25+atan(reflection.y,-reflection.z)*1.54);
 vec3 coast=texture2D(horizon,clamp(mirrored,.001,.999)).rgb;
 color=mix(color,coast*(.95+glow),.45*pow(1.-facing,2.));
 float edge=max(abs(p.x)-3.05,abs(p.y)-6.7);
 color*=.68+.32*smoothstep(-.1,.25,edge);
 color+=vec3(1.,.84,.59)*glow*.85+abs(ripple)*.8;
 vec2 wake=hull.xy-p;
 float foam=abs(abs(wake.y)-.22*wake.x-.23+.125*w);
 float white=hull.z*smoothstep(-.8,.7,wake.x)*(1.-smoothstep(.1,10.,wake.x))*(1.-smoothstep(.0,.39,foam));
 color=mix(color,vec3(.85,.98,1.),white*.74);
 gl_FragColor=vec4(color*vec3(1.,light,light),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
 }))
 private nextRing=0
 private boat=cutter()
 private animal=mackerel()
 private fish=this.animal.fish
 private spray=new T.InstancedMesh(new T.SphereGeometry(.024,6,4),new T.MeshBasicMaterial({color:0xcffaff}),128)
 private fishAt=-10
 private sailAt=-100
 private nextEvent=8
 private lastPlayer?:Vec
 private lastAttack=false
 private landing=false
 private stride=0
 private lunging=false
 private raised=[false,false]
 private random=randomSource()
 weather=.65
 evening=false
 onStep=(x:number,water:boolean,strength:number)=>{void x;void water;void strength}
 constructor(private scene:T.Scene,private hall:T.Group,private mat:T.Mesh){
  scene.add(this.root)
  this.deck=dressCourt(mat)
  this.root.add(this.mountains,this.deck,this.flock.wings)
  this.spray.frustumCulled=false
  this.root.add(this.spray,this.sun,this.sky,this.bed,this.points,this.water,this.boat,this.fish)
  this.water.rotation.x=-Math.PI/2
  this.water.position.y=-.012
  this.sun.position.set(6,10,-5)
  this.sun.castShadow=true
  Object.assign(this.sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:.1,far:36})
  this.sun.shadow.mapSize.set(1024,1024)
  this.sun.shadow.normalBias=.025
  this.mat.receiveShadow=true
  const positions=new Float32Array(900*3)
  for(let i=0;i<positions.length;i+=3){
   positions[i]=this.random()*25-12.5
   positions[i+1]=this.random()*12
   positions[i+2]=this.random()*24-17
  }
  this.particles.setAttribute('position',new T.BufferAttribute(positions,3))
  this.set(0)
 }
 set(index:number){
  if(index===this.season)return
  this.season=index
  this.hall.visible=index===5
  this.root.visible=index!==5
  this.mat.visible=index!==4
  this.sun.shadow.needsUpdate=true
  this.scene.background=new T.Color(0xb3dafa)
  this.scene.environment=null
  this.scene.fog=new T.Fog(index===5?0x101b27:0xdde9ee,12,index===5?58:52)
  if(index===5){this.scene.background=new T.Color(0x101b27);return}
  const sea=index===4
  this.deck.visible=!sea
  this.mountains.select(index)
  this.water.visible=sea
  this.bed.visible=!sea
  this.points.visible=!sea
  this.lastPlayer=undefined
  this.stride=0;this.landing=false;this.raised=[false,false];this.lunging=false
  this.fishAt=-10;this.sailAt=-100;this.nextEvent=this.clock+6
  for(const ring of this.water.material.uniforms.rings.value)ring.z=-10
  if(!sea)this.forest(index)
  const install=()=>{
   const hdr=this.env.get(sea)
   if(!hdr||this.season===5||(this.season===4)!==sea)return
   this.scene.background=this.scene.environment=hdr
   if(sea)this.water.material.uniforms.skyMap.value=hdr
   this.scene.environmentIntensity=.48
   this.scene.backgroundRotation.set(sea?-.06:-.02,sea?2.1:3.7,0)
  }
  if(this.env.has(sea))install()
  else if(!this.loaded.has(sea)){
   this.loaded.add(sea)
   new HDRLoader().load(import.meta.env.BASE_URL+(sea?'secluded_beach':'alps_field')+'.hdr',hdr=>{
    hdr.mapping=T.EquirectangularReflectionMapping
    this.env.set(sea,hdr);install()
   },undefined,()=>this.loaded.delete(sea))
  }
 }
 private forest(index:number){
  const rand=randomSource()
  this.flowers?.material.map?.dispose()
  this.bed.traverse(o=>{
   if(o instanceof T.Mesh){if(o instanceof T.InstancedMesh&&o!==this.flowers)o.material.map?.dispose();o.geometry.dispose();o.material.dispose();if(o instanceof T.InstancedMesh)o.dispose()}
  })
  this.bed.clear();this.trees=[]
  const palette=palettes[index]
  const floor=new T.Mesh(new T.CircleGeometry(16,64),new T.MeshStandardMaterial({color:index===3?0xe2ecff:0x374d23}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-.11;floor.receiveShadow=true
  this.bed.add(floor,ridge(index,rand),ferns(index,rand))
  if(index!==3)this.bed.add(blossomSprays(index,rand))
  const varieties=['Ash Small','Pine Small','Aspen Small','Oak Small','Ash Medium','Aspen Medium','Pine Small','Oak Small','Bush 2','Bush 1','Pine Medium','Ash Small','Aspen Small','Pine Small']
  for(let i=0;i<varieties.length;i++){
   const tree=new Tree()
   tree.loadPreset(varieties[i])
   const pine=varieties[i].startsWith('Pine')
   const bush=varieties[i].startsWith('Bush')
   tree.options.seed=21+i
   tree.options.leaves.tint=pine?(index===3?0xb2cee1:0x5b9755):index===0&&i%3!==0?0xffbdd7:palette[i%3]
   tree.options.leaves.count=index===3&&!pine?2:pine?13:18
   tree.options.branch.levels=2
   tree.generate()
   const sign=i%2===0?1:-1
   tree.position.set(sign*(bush?5.35:5.24+rand()*2.5),-.1,bush?-2-i%2*4:4-i*1.56)
   tree.rotation.y=rand()*6
   tree.scale.setScalar((bush?2.2:5.4+rand()*6.2)/new T.Box3().setFromObject(tree).getSize(new V()).y)
   tree.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=i<6})
   this.bed.add(tree);this.trees.push(tree)
  }
  for(const kind of ['grass','stone','flower']){
   const grass=kind==='grass',stone=kind==='stone'
   const count=grass?4200:stone?105:180
   const mesh=new T.InstancedMesh(grass?new T.ConeGeometry(.035,.52,3):new T.IcosahedronGeometry(stone?.73:.064,1),new T.MeshStandardMaterial({roughness:.96}),count)
   const dummy=new T.Object3D()
   for(let i=0;i<count;i++){
    const z=rand()*22-15
    const x=(rand()>.5?1:-1)*((z < -9?0:4.45)+rand()*10)
    dummy.position.set(x,stone?-.24:grass?.03:index===2?-.038:rand()*.33,z)
    dummy.rotation.set(rand()*.7,rand()*6,rand()-.5)
    dummy.scale.setScalar(.35+rand()*.96)
    if(stone)dummy.scale.y*=.67
    if(!stone&&!grass)dummy.scale.y*=index===2?.15:.55
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
    const color=stone?(index===3?0xb6c7d0:0x635c50):grass?palette[2]:palette[index===0?1:3]
    mesh.setColorAt(i,new T.Color(color).multiplyScalar(.45+rand()*.84))
   }
   mesh.receiveShadow=true
   this.bed.add(mesh)
  }
  this.flowers=undergrowth(index,rand)
  this.bed.add(this.flowers)
  this.points.material.map?.dispose()
  this.points.material.map=flake(index)
  this.points.material.needsUpdate=true
  this.points.material.size=index===2?.165:index===0?.124:index===3?.109:.056
  this.points.material.depthWrite=false
  this.points.material.color.setHex(index===0?0xffafc8:palette[3])
 }
 event(fish:boolean){
  if(fish)this.fishAt=this.clock
  else this.sailAt=this.clock-24
 }
 private splash(x:number,z:number,strength:number){
  this.water.material.uniforms.rings.value[this.nextRing++%16].set(x,z,this.clock,strength)
 }
 update(dt:number,p:Vec,reduced:boolean,attacking:boolean,feet:Vec[],lunge:boolean){
  if(!this.root.visible)return
  this.mountains.material.uniforms.dusk.value=this.evening?1:0
  this.clock+=dt
  const t=this.clock,sea=this.season===4
  this.flock.wings.visible=!reduced
  this.flock.move(t)
  this.sun.intensity=this.evening?2.7:this.season===1?3.3:2.05
  this.sky.color.setHex(this.evening?0xffd0a5:this.season===3?0xaeccff:0xd8eeff)
  this.sky.intensity=this.evening?.62:.94
  this.sun.shadow.camera.updateProjectionMatrix()
  this.sun.color.setHex(this.evening?0xffb16e:this.season===3?0xc6deff:this.season===2?0xffbc78:0xffedcd)
  this.sun.position.y=this.evening?4:10
  this.scene.backgroundIntensity=this.evening?.38:.85
  this.water.material.uniforms.light.value=this.evening?.62:1
  this.water.material.uniforms.horizon.value=this.mountains.material.uniforms.image.value
  this.water.material.uniforms.time.value=t
  this.water.material.uniforms.wind.value=this.weather
  this.points.material.opacity=reduced?0:Math.min(1,this.weather*1.42)
  this.particles.setDrawRange(0,this.season===1?80:Math.floor(900*this.weather))
  if(!sea&&!reduced){
   for(const tree of this.trees)tree.update(t)
   const a=this.particles.attributes.position
   for(let i=0;i<a.count;i++){
    const sway=Math.sin(t*.83+i*5)
    a.setX(i,a.getX(i)+dt*sway*.32)
    a.setY(i,(a.getY(i)+12-dt*(this.season===3?1.16:this.season===1?sway*.27:.68+.22*sway))%12)
   }
   a.needsUpdate=true;this.points.position.x=Math.sin(t*.75)*.9
  }
  if(sea&&attacking&&!this.lastAttack){
   this.splash(.17,-4.6,.58)
   this.onStep(.17,true,.37)
  }
  this.lastAttack=attacking
  const old=this.lastPlayer??p
  this.stride+=Math.hypot(old.x-p.x,old.z-p.z)
  const down=feet.filter((foot,i)=>{
   const touchdown=this.raised[i]&&foot.y<=.018
   this.raised[i]=foot.y>.018
   return touchdown
  })
  if(p.y>.01)this.landing=true
  else if(this.landing||(lunge&&!this.lunging)||(down.length&&this.stride>.19)||this.stride>.67){
   const amount=this.landing?1:lunge?.77:.55
   const foot=lunge?[...feet].sort((a,b)=>a.z-b.z)[0]:down[0]??[...feet].sort((a,b)=>a.y-b.y)[0]
   if(sea){
    const contacts=this.landing&&feet.length?feet:[foot??p]
    for(const point of contacts)this.splash(point.x,point.z-.05,amount)
   }
   this.onStep(foot?.x??p.x,sea,amount)
   this.stride=0;this.landing=false
  }
  this.lunging=lunge
  this.lastPlayer=p
  if(sea&&t>this.nextEvent&&!reduced){
   this.event(this.random()>.42);this.nextEvent=t+9+this.random()*12
  }
  let drops=0
  const matrix=new T.Matrix4()
  if(sea&&!reduced)for(const ring of this.water.material.uniforms.rings.value){
    const since=t-ring.z
    if(since>.52)continue
    for(let j=0;j<8;j++){
      const y=since*((1.65+j*.14)*ring.w-4.9*since)
      if(y<0)continue
      const radius=since*(1+j*.14)
      this.spray.setMatrixAt(drops++,matrix.makeTranslation(ring.x+Math.sin(j*2.4)*radius,y,ring.y+Math.cos(j*2.4)*radius))
    }
  }
  this.spray.count=drops;this.spray.instanceMatrix.needsUpdate=true
  const age=t-this.fishAt
  this.fish.visible=sea&&age<1.5
  this.fish.position.set(-6.95+age*2.42,3.8*age*(1.5-age),-3.5)
  this.animal.tail.rotation.y=Math.sin(age*22)*.75
  this.fish.rotation.y=.18*Math.sin(age*12)
  this.fish.rotation.x=.32*Math.cos(age*7)
  this.fish.rotation.z=Math.atan2(5.7-7.6*age,2.42)
  if(sea&&age>=1.5&&age-dt<1.5){
   this.splash(-3.32,-3.5,1)
   this.onStep(-2.4,true,.73)
  }
  this.boat.visible=sea&&t-this.sailAt<42
  this.boat.position.set((t-this.sailAt)*1.6-32,.16+Math.sin(t)*.09,-21)
  this.boat.rotation.z=.036*Math.sin(t)
  this.boat.rotation.x=.085*Math.sin(t*.69)
  this.boat.rotation.y=-.27
  this.water.material.uniforms.hull.value.set(this.boat.position.x+1,-21,this.boat.visible?1:0)
  if(this.boat.visible&&Math.floor(t*3)!==Math.floor((t-dt)*3))this.splash(this.boat.position.x-1,-21,.39)
 }
}

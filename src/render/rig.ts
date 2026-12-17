import { Vector3, AnimationMixer, LoopOnce, LoopRepeat, type AnimationAction, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export type RigSpec = {
  path:string
  head:string
  racketSocket:string
  clips:Partial<Record<'idle'|'shuffle'|'split'|'retreat'|'recover'|'scissor'|'lunge'|'jump'|'land'|'smash'|'clear'|'drop'|'drive'|'block'|'lift'|'serve',string>>
}

export class AthleteRig {
  readonly mixer:AnimationMixer
  private action?:AnimationAction
  private constructor(readonly root:Object3D,private readonly head:Object3D,readonly socket:Object3D,
    private readonly actions:Map<string,AnimationAction>) {
    this.mixer=new AnimationMixer(root)
  }
  static async load(spec:RigSpec) {
    const gltf=await new GLTFLoader().loadAsync(spec.path)
    const head=gltf.scene.getObjectByName(spec.head)
    const socket=gltf.scene.getObjectByName(spec.racketSocket)
    if(!head||!socket)throw Error('Athlete GLB is missing the configured head or racket socket')
    const actions=new Map<string,AnimationAction>()
    const rig=new AthleteRig(gltf.scene,head,socket,actions)
    for(const [key,name] of Object.entries(spec.clips)){
      const clip=gltf.animations.find(item=>item.name===name)
      if(!clip)throw Error('Athlete GLB is missing clip '+name)
      actions.set(key,rig.mixer.clipAction(clip))
    }
    rig.root.traverse(node=>{node.castShadow=true})
    return rig
  }
  private shoes?:Object3D[]
  feet(){
    this.shoes??=['FootL','FootR'].map(name=>this.root.getObjectByName(name)).filter((shoe):shoe is Object3D=>!!shoe)
    return this.shoes.map(shoe=>shoe.getWorldPosition(new Vector3()))
  }
  update(key:string,dt:number,firstPerson:boolean,strokeTime?:number) {
    this.head.visible=!firstPerson
    const next=this.actions.get(key)??this.actions.get('idle')
    if(next&&next!==this.action){
      this.action?.fadeOut(.14)
      next.reset()
      next.paused=strokeTime!==undefined
      const loop=key==='idle'||key==='shuffle'
      next.setLoop(loop?LoopRepeat:LoopOnce,loop?Infinity:1)
      next.clampWhenFinished=!loop
      next.fadeIn(.14).play()
      this.action=next
    }
    if(this.action&&strokeTime!==undefined){
      this.action.time=Math.min(.995,Math.max(0,.5+strokeTime))
      this.mixer.update(dt)
    }else this.mixer.update(dt)
  }
}

import {Euler,Quaternion,Vector3} from 'three'
import {contactBlend} from '../motion/live'
import {angles,type Shot} from '../sim/drill'
import {clamp} from '../sim/court'

export const gripLength=.45
// Shared by the match and two-up slow motion. Both use exactly one physical
// string bed and retain the same contact window.
export function mountedFace(q:Quaternion,socket:Vector3,palm:Vector3,t:number){
 const shaft=new Vector3(0,gripLength,0).applyQuaternion(q)
 if(Math.abs(t)<.105){
  const toward=socket.clone().sub(palm)
  const turn=new Quaternion().setFromUnitVectors(shaft.clone().normalize(),toward.normalize())
  q.premultiply(new Quaternion().slerp(turn,clamp((.105-Math.abs(t))/.055,0,1)))
  shaft.set(0,gripLength,0).applyQuaternion(q)
 }
 return shaft.add(palm)
}
// The face is the physics socket. Turn the shaft toward the reaching hand
// before solving the elbow, leaving both the face and shaft length fixed.
export function strokeRotation(shot:Shot,t:number,hand:number,reachX=0,reachZ=0,touch?:number){
 if(shot==='drop'&&touch!==undefined){
  const open=clamp((touch-1.05)*1.12,-.9,.98)
  const tip=new Vector3(hand*.22+reachX*.53,open,-.94+reachZ*.42).normalize()
  const hold=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),tip)
  const ready=new Quaternion().setFromEuler(new Euler(-.68,hand*.18,-hand*.26))
  return hold.slerp(ready,clamp((Math.abs(t)-.18)/.32,0,1))
 }
 const a=angles(shot,t,hand)
 const q=new Quaternion().setFromEuler(new Euler(a.x,a.y,a.z))
 const guide=contactBlend(t)
 const high=shot==='clear'||shot==='smash'||shot==='drop'
 if(!guide||shot==='serve')return q
 const actual=new Vector3(0,1,0).applyQuaternion(q)
 const across=clamp((-hand*reachX-.22)/.58,0,1)
 const x=clamp(reachX*.62-hand*across*.12,-.85,.78)
 const axis=high?new Vector3(x,1,-.25+reachZ*.7):
  shot==='lift'?new Vector3(.09*hand+x,-.35,-.91+reachZ*.6):
  new Vector3(.22*hand+x,.2,-.86+reachZ*.5)
 const weight=high?Math.min(1,Math.abs(reachX)*1.75+Math.abs(reachZ)):shot==='lift'?1:across
 const turn=new Quaternion().setFromUnitVectors(actual,axis.normalize())
 return q.premultiply(new Quaternion().slerp(turn,guide*weight))
}

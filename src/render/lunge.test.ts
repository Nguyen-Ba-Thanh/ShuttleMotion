import {test,expect,vi,afterEach} from 'vitest'
import {Vector3} from 'three'
import {PlayerModel} from './athlete'
import {racket} from '../sim/drill'
import {strokeRotation,gripLength,mountedFace} from './strokeGrip'

afterEach(()=>vi.unstubAllGlobals())
function player(){
 const paint=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>Reflect.get(o,k)??(()=>{})})
 vi.stubGlobal('document',{createElement:()=>({getContext:()=>paint})})
 return new PlayerModel(0x42dfab)
}
test.each([-1,1])('a lift raises then plants the racket foot and holds the step through impact for hand %d',hand=>{
 const model=player()
 function plant(t:number,x=0){
  const p=racket({x:0,y:0,z:0},'lift',t,hand,undefined,{x,y:0,z:0})
  const q=strokeRotation('lift',t,hand,x)
  const face=new Vector3(p.x,p.y,p.z)
  const grip=new Vector3(0,-gripLength,0).applyQuaternion(q).add(face)
  model.pose(1+t,0,0,hand,false,grip,'lift',t,0,0,undefined,0,undefined,x)
  const feet=model.feet()
  return {foot:feet[hand===1?1:0],back:feet[hand===1?0:1],error:mountedFace(q,face,model.grip(hand),t).distanceTo(face)}
 }
 const hit=plant(0)
 expect(plant(-.2).foot.y).toBeGreaterThan(.045)
 expect(hit.foot.z).toBeLessThan(-.51)
 expect(hit.foot.y).toBeCloseTo(0,2)
 expect(hit.back.z-hit.foot.z).toBeGreaterThan(.86)
 expect(plant(.085).foot.distanceTo(hit.foot)).toBeLessThan(.045)
 expect(plant(.44).foot.z-hit.foot.z).toBeGreaterThan(.46)
 expect(hit.error).toBeLessThan(.04)
 const across=plant(0,-hand*.75)
 expect((hit.foot.x-across.foot.x)*hand).toBeGreaterThan(.18)
})

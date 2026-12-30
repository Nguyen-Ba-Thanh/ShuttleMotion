import {test,expect,vi,afterEach} from 'vitest'
import {Vector3} from 'three'
import {PlayerModel} from '../render/athlete'
import {offset} from './retarget'

afterEach(()=>{vi.unstubAllGlobals()})
test('special strokes change recovery, never replace the grip in the contact interval',()=>{
 // Only the kit texture needs a browser. Use the real bones, arm solver and Three transforms.
 const paint=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>Reflect.get(o,k)??(()=>{})})
 vi.stubGlobal('document',{createElement:()=>({getContext:()=>paint})})
 const model=new PlayerModel(0x42dfab)
 for(const hand of [-1,1]){
  const grip=new Vector3(.5*hand,1.63,-.37)
  function sample(t:number,custom:boolean){
   model.pose(0,0,0,hand,false,grip,'drop',t,0,0,undefined,0,undefined,0,0,
    custom?offset('drop',t,'cut',{bank:.09,elbow:.3,balance:.13}):undefined)
   return [model.grip(hand).clone(),model.grip(-hand).clone()]
  }
  for(const t of [-.065,0,.065])expect(sample(t,true)).toEqual(sample(t,false))
  expect(sample(.21,true)[0].distanceTo(sample(.21,false)[0])).toBeGreaterThan(.02)
  expect(sample(.21,true)[1].distanceTo(sample(.21,false)[1])).toBeGreaterThan(.01)
  expect(offset('smash',.2,'cut')).toBeUndefined()
 }
})

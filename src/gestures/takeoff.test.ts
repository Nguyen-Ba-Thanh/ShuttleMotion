import {test,expect} from 'vitest'
import {CameraPlay} from './cameraPlay'

test.each([-1,0,1])('torso motion before takeoff sets jump direction %i',side=>{
 const driver=new CameraPlay()
 const events=[]
 for(let seq=0;seq<9;seq++){
  const landmarks=Array.from({length:33},()=>({x:.5,y:.4,z:0,visibility:1}))
  landmarks[11].x=.61;landmarks[12].x=.39
  for(const point of landmarks){
   point.x-=side*Math.max(0,seq-3)*.016
   if(seq>=6)point.y-=.07
  }
  events.push(...driver.update({captureMs:seq*40,width:640,height:480,handedness:'right',landmarks,seq},
   {lowImpact:false,serving:false,equipment:false}))
 }
 expect(events.filter(e=>e.kind==='jump').map(e=>e.direction)).toEqual([side])
})

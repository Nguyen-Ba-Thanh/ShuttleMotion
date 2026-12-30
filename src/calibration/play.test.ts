import {test,expect} from 'vitest'
import {CourtControl,orient,stick} from './play'
import {Heuristic} from '../gestures/recognizer'
import type {PoseFrame} from '../vision/types'

function frame(t:number,step=0,dy=0,back=false,feet=false):PoseFrame{
 const l=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0}))
 const put=(i:number,x:number,y:number)=>l[i]={x:.5+(x+step)*(back?1:-1),y:y+dy,z:0,visibility:1}
 put(11,-.1,.29);put(12,.1,.29);put(14,.14,.44);put(16,.21,.48);put(20,.23,.49)
 if(feet){
  put(23,-.06,.57);put(24,.06,.57)
  put(29,-.08,.88);put(30,.08,.88);put(31,-.08,.89);put(32,.08,.89)
 }
 return {seq:t,captureMs:t,landmarks:l,handedness:'right',width:960,height:720}
}
test.each([false,true])('calibrate using shoulders and turn a short step into a reachable lane, back=%s',back=>{
 const c=new CourtControl()
 for(let t=0;t<=400;t+=50)c.read(frame(t,0,0,back),'auto',1,false)
 expect(c.back).toBe(back)
 for(let t=450;t<=650;t+=50)c.read(frame(t,.093,0,back),'auto',1,false)
 expect(c.x).toBeGreaterThan(.85)
 expect(c.read(frame(700,0,0,!back),'auto',1,false)).toBeUndefined()
 expect(c.back).toBe(back)
})
test('missing body, wrists and one ankle cannot invent a position, a rod or a jump',()=>{
 const c=new CourtControl()
 expect(c.read({...frame(0),landmarks:[]},'auto',1,false)).toBeUndefined()
 expect(stick({...frame(20),handedness:'left'})).toBeUndefined()
 const r=new Heuristic()
 r.playing=true
 const events=[0,75,150,225,300,375].flatMap(t=>{
  const f=frame(t,0,0,false,true)
  return r.update({...f,landmarks:f.landmarks.map((v,i)=>i===29?{...v,y:v.y-.2}:v)})
 })
 expect(events).toHaveLength(0)
})
test('a virtual extension stays independent from measured equipment and changes with hand',()=>{
 const front=frame(0), rear=orient(frame(0,0,0,true),true)
 expect(stick(front)?.tip.x).toBeLessThan(front.landmarks[16].x)
 expect(stick(rear)?.tip.x).toBeCloseTo(stick(front)!.tip.x)
 expect(front.racket).toBeUndefined()
})
test.each([true,false])('detect one jump without a wrist, feet visible=%s',feet=>{
 const r=new Heuristic()
 r.playing=true;r.lowImpact=true
 const events=[0,0,0,0,.062,.066,.018,-.054,-.06,0,0,0].flatMap((dy,i)=>{
  const f=frame(i*62,0,dy,false,feet)
  return r.update({...f,landmarks:f.landmarks.map((p,i)=>i===16?{...p,visibility:0}:p)})
 })
 expect(events.map(e=>e.kind)).toEqual(['jump'])
})
test('real jumping is recognized even with low-impact assistance enabled',()=>{
 const r=new Heuristic()
 r.playing=true;r.lowImpact=true
 expect([0,0,0,0,-.062,-.069,-.04,0,0].flatMap((y,i)=>r.update(frame(i*50,0,y,false,true))).map(e=>e.kind)).toEqual(['jump'])
})
test('short forearm swing without hips emits once, whole body translation stays quiet',()=>{
 const r=new Heuristic()
 r.playing=true
 const events=[0,0,0,.03,.085,.15,.16,.05,0].flatMap((dx,i)=>{
  const f=frame(i*60,i*.012)
  return r.update({...f,landmarks:f.landmarks.map((p,j)=>j===16?{...p,x:p.x+dx}:p)})
 })
 expect(events.map(e=>e.kind)).toEqual(['drive'])
})

test('distant full-body camera can settle, detect facing and move with a 40 px shoulder span',()=>{
 const c=new CourtControl()
 const distant=(t:number,step=0)=>{
  const f=frame(t,step,0,true,true)
  return {...f,landmarks:f.landmarks.map(p=>({...p,x:.5+(p.x-.5)*.21,y:.5+(p.y-.5)*.21}))}
 }
 for(let t=0;t<400;t+=60)c.read(distant(t),'auto',1,false)
 expect(c.read(distant(420),'auto',1,false)?.settled).toBe(true)
 expect(c.back).toBe(true)
 for(let t=480;t<800;t+=60)c.read(distant(t,.13),'auto',1,false)
 expect(c.x).toBeGreaterThan(.85)
})

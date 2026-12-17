import {test,expect} from 'vitest'
import feet from '../../docs/evidence/outdoors/footwork-fit.json'
import strokes from '../../docs/evidence/outdoors/motion-fit.json'
import {gait} from './gait'
import {plant} from './feet'
test('separate footwork and stroke corpora with at least 20 contributing clips each',()=>{
 const all=[...feet,...strokes]
 expect(new Set(all.map(c=>c.sha256)).size).toBe(all.length)
 expect(new Set(all.map(c=>c.id)).size).toBe(all.length)
 for(const clips of [feet,strokes])expect(clips.filter(c=>c.frames>=6).length).toBeGreaterThanOrEqual(20)
 expect(plant(Array(12).fill({t:0,weight:1,values:[.5,.6,.12]}))).toBeUndefined()
})
test('depth selects a different stance and stride stays continuous on wrap',()=>{
 const pose=(step:number,depth:number)=>gait(step,1,depth,0,0,0,0)
 expect(pose(0,1).width).not.toBeCloseTo(pose(0,-1).width,3)
 expect(pose(0,1).stride).toBeCloseTo(pose(Math.PI*2,1).stride)
})

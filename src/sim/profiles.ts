import type { RigSpec } from '../render/rig'

export type Levels = { speed: number; jump: number; power: number; recovery: number }
type Profile = { name:string;role:string;color:number;levels:Levels;rig?:RigSpec }
function rig(index:number):RigSpec{
  const keys=['idle','shuffle','split','retreat','recover','scissor','jump','land','lunge','block','smash','clear','drive','lift','drop','serve']
  return {path:'players/'+index+'.glb',head:'Head',racketSocket:'Grip',clips:Object.fromEntries(keys.map(k=>[k,k]))}
}
export const roster:Profile[] = [
  { name:'Minh An', role:'Cân bằng', rig:rig(0),color:0x42dfab, levels:{speed:3,jump:3,power:3,recovery:3} },
  { name:'Gia Huy', role:'Tấn công', rig:rig(1),color:0xff835b, levels:{speed:3,jump:4,power:5,recovery:2} },
  { name:'Linh Vy', role:'Phòng thủ', rig:rig(2),color:0x83aeff, levels:{speed:5,jump:2,power:2,recovery:4} },
]
export const values = (level: Levels) => ({ speed:2.1 + level.speed*.48, jump:.23 +(level.jump-1)*.125, power:.85+level.power*.07, recovery:.58-level.recovery*.07 })

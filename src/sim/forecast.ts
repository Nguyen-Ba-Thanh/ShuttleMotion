import {Flight,step,type Vec} from './court'

// Same integrator, drag and clipped terminal segment as the running drill.
export function forecast(flight:Flight){
 const copy=new Flight({...flight.p},{...flight.v})
 const points:Vec[]=[copy.p]
 for(let i=0;i<6/step;i++){
  const end=copy.advance()
  points.push(copy.p)
  if(end)return {points,end}
 }
 return {points,end:undefined}
}

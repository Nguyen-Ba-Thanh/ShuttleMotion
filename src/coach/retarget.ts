import {clamp} from '../sim/court'
import type {Shot} from '../sim/drill'
import {variants,type Variant,type StyleOffset} from './profile'

export type Retarget=StyleOffset&{sweep?:number;rise?:number;pole?:number}
const follow: Record<Variant,Retarget>={
 cut:{bank:-.11,elbow:-.29,balance:.115,sweep:-.135},
 punch:{bank:.07,elbow:.36,balance:-.14,sweep:.066},
 push:{bank:-.06,elbow:.23,balance:.085,sweep:-.074}
}
export function offset(shot:Shot,t:number,id?:Variant,personal?:StyleOffset):Retarget|undefined{
 if(Math.abs(t)<=.065||Math.abs(t)>=.46)return
 if(!id||variants[id].base!==shot||t<0)return personal
 const value=follow[id]
 const fade=Math.sin(Math.PI*(t-.065)/.395)**2
 return {sweep:fade*(value.sweep??0),bank:clamp((personal?.bank??0)+fade*value.bank,-.18,.18),
  elbow:clamp((personal?.elbow??0)+fade*value.elbow,-.65,.65),
  balance:clamp((personal?.balance??0)+fade*value.balance,-.34,.34)}
}

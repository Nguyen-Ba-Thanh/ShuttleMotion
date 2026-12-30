import {test,expect} from 'vitest'
import {restore,snapshot} from './room'
import {Duel} from '../sim/duel'
import {roster} from '../sim/profiles'
import {forecast} from '../sim/forecast'
test('guest forecasts refresh on a paced second contact but keep the arc within a stroke',()=>{
 const host=new Duel(roster[0].levels,5,-1),guest=new Duel(roster[0].levels,5,-1)
 const sync=()=>restore(guest,structuredClone(snapshot(host,false)))
 host.command(0,'serve',0)
 expect(sync()).toBe(true)
 const old=guest.sides[0].flight!
 host.tick(.1)
 expect(sync()).toBe(true)
 expect(guest.sides[0].flight).toBe(old)
 host.sides[1].struck={ball:{x:.86,z:3.6,y:3.12},swing:{id:'net',lane:0,power:1.08,shot:'smash',at:.1}}
 host.command(1,'smash',0)
 expect(sync()).toBe(true)
 expect(guest.sides[0].flight).not.toBe(old)
 expect(forecast(guest.sides[0].flight!)).toEqual(forecast(host.sides[0].flight!))
 const packet=structuredClone(snapshot(host,false))
 packet.players[1].flight!.gravityScale=60
 expect(restore(guest,packet)).toBe(false)
})

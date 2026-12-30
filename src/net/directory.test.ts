import {it,expect} from 'vitest'
import {listing,openCourt} from './directory'

it('validates public room cards and never randomly joins a full room or our own',()=>{
 const game={mode:'keyboard' as const,code:'129411',world:1,limit:10,playing:true,count:1,score:[3,4]}
 expect(listing({...game,score:[-1,0]})).toBe(false)
 expect(listing({...game,world:6})).toBe(false)
 expect(listing({...game,code:'not a room'})).toBe(false)
 const waiting={...game,code:'190142',playing:false}
 expect(listing({...game,mode:'mixed'})).toBe(false)
 expect(listing({...game,mode:undefined})).toBe(false)
 expect(listing({...game,mode:'camera'})).toBe(true)
 expect(openCourt([waiting],game.code,'camera')).toBeUndefined()
 expect(openCourt([game,waiting],waiting.code,'keyboard')).toBeUndefined()
 expect(openCourt([game,waiting],game.code,'keyboard')).toEqual(waiting)
})

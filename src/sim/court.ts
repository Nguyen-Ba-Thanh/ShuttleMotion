export const court = { halfWidth: 2.59, doublesWidth: 3.05, halfLength: 6.7, net: 1.524, service: 1.98 }
// The tape is measured from the floor to its upper edge. A shallow parabola
// interpolates the specified centre and post heights for mesh and collision.
export const netHeight=(x:number)=>court.net+(1.55-court.net)*Math.min(1,Math.abs(x)/court.doublesWidth)**2
export type Vec = { x: number; y: number; z: number }
export const mix = (a: Vec, b: Vec, t: number): Vec => ({
  x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t,
})
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const distance = (a: Vec, b: Vec) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z)
export const gravity = 9.81
export const step = 1 / 120
export class Flight {
  constructor(public p: Vec, public v: Vec, public gravityScale=1) {}
  clone(){return new Flight({...this.p},{...this.v},this.gravityScale)}
  advance(dt = step) {
    const previous = this.p
    const drag = .019 * Math.hypot(this.v.x, this.v.y, this.v.z)
    this.v = { x: this.v.x * (1-drag*dt), y: this.v.y * (1-drag*dt)-gravity*this.gravityScale*dt, z: this.v.z * (1-drag*dt) }
    this.p = { x: previous.x + this.v.x*dt, y: previous.y + this.v.y*dt, z: previous.z + this.v.z*dt }
    if (previous.z !== 0 && previous.z * this.p.z <= 0) {
      const crossing = mix(previous, this.p, previous.z / (previous.z-this.p.z))
      if (crossing.y <= netHeight(crossing.x) && Math.abs(crossing.x) <= court.doublesWidth) {
        this.p = {...crossing,z:0}
        return 'net'
      }
    }
    if (this.p.y <= 0) {
      this.p = {...mix(previous, this.p, previous.y / (previous.y-this.p.y)),y:0}
      return Math.abs(this.p.x) <= court.halfWidth && Math.abs(this.p.z) <= court.halfLength ? 'in' : 'out'
    }
  }
}
const cache = new Map<string, Vec>()
export function solve(origin: Vec, target: Vec, seconds: number) {
  const key = JSON.stringify([origin,target,seconds])
  const cached = cache.get(key)
  if (cached) return { ...cached }
  let velocity = { x:(target.x-origin.x)/seconds, y:(target.y-origin.y)/seconds + gravity*seconds/2, z:(target.z-origin.z)/seconds }
  for (let iteration=0; iteration<16; iteration++) {
    const trial = new Flight(origin, velocity)
    const count = Math.round(seconds/step)
    for(let i=0;i<count;i++) {
      // Evaluate the trajectory without collision clipping during the solve.
      const speed = Math.hypot(trial.v.x,trial.v.y,trial.v.z)
      const damping = 1-.019*speed*step
      trial.v = { x:trial.v.x*damping, y:trial.v.y*damping-gravity*step,z:trial.v.z*damping }
      trial.p = {x:trial.p.x+trial.v.x*step,y:trial.p.y+trial.v.y*step,z:trial.p.z+trial.v.z*step}
    }
    velocity = { x:velocity.x+(target.x-trial.p.x)/seconds, y:velocity.y+(target.y-trial.p.y)/seconds, z:velocity.z+(target.z-trial.p.z)/seconds }
  }
  if(cache.size>=256) cache.clear()
  cache.set(key,velocity)
  return { ...velocity }
}

export type Hand = 'left' | 'right'
export type Point3 = Readonly<{x:number;y:number;z:number;visibility:number}>
export type RacketObservation = Readonly<{x:number;y:number;w:number;h:number;confidence:number}>
export type PoseFrame = Readonly<{
  seq:number;captureMs:number;width:number;height:number;landmarks:readonly Point3[];worldLandmarks?:readonly Point3[];handedness:Hand;racket?:RacketObservation
}>

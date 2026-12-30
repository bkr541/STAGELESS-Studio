import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_COLOSSUS_MODULE_TYPE_ID=cinema2StableId<Cinema2ModuleTypeId>('colossus-native')

/** COLOSSUS: a sold-out colossal stadium. World units, Y up, the hero hung at the origin over a centre stage, the long axis on X. */
export const COLOSSUS_PATTERNS = [
  { value: 'lights', label: 'Sea of Lights' }, { value: 'wave', label: 'Stadium Wave' },
  { value: 'stunt', label: 'Card Stunt' }, { value: 'ripple', label: 'Ripple' },
  { value: 'bounce', label: 'Bounce' }, { value: 'finale', label: 'Finale' },
] as const
export type ColossusPattern = typeof COLOSSUS_PATTERNS[number]['value']
export const COLOSSUS_PALETTE = {
  background: [6/255,9/255,22/255,1], structural: [62/255,70/255,92/255,1],
  primary: [0,216/255,229/255,1], secondary: [1,46/255,142/255,1], accent: [240/255,247/255,1,1],
} as const
/**
 * The space every hero is scaled to fill, whatever its shape: from From the Pitch, a little over a third of the picture wide and under half
 * of it tall. A model grows until its width, height or depth reaches this.
 */
export const HERO_SIZE = { width: 8.2, height: 5.8, depth: 4.8 } as const
/** Where the hero's middle hangs, and the height its underside is lifted to stay above. */
export const HERO_CENTER_Y = -.5
export const HERO_FLOOR_Y = -4.1
export const HERO_RADIUS = Math.hypot(HERO_SIZE.width,HERO_SIZE.height)/2
export const HERO_OFFSET = .4
export const COLOSSUS_FLOOR_Y = -5.25

export type Point = readonly [number,number,number]
export type ColossusView = 'pitch' | 'crowd' | 'upper' | 'tower' | 'overhead'
export const COLOSSUS_VIEWS: Readonly<Record<ColossusView, { label: string; position: Point; target: Point; fovDegrees: number }>> = {
  pitch: { label: 'From the Pitch', position: [-1.1,-4.15,10.7], target: [0,.55,0], fovDegrees: 62 },
  crowd: { label: 'In the Crowd', position: [-9.4,-4.46,6.1], target: [0,-1.5,0], fovDegrees: 60 },
  upper: { label: 'Upper Deck', position: [26.4,8,0], target: [-2,-.6,0], fovDegrees: 50 },
  tower: { label: 'Floodlight Tower', position: [-23.5,17.5,19], target: [1,-3.4,-1.5], fovDegrees: 50 },
  overhead: { label: 'Straight Overhead', position: [0,43,9], target: [0,-4,.6], fovDegrees: 52 },
}
export const COLOSSUS_CAMERA_BOUNDS = { min: [-30,-4.8,-3], max: [28,46,24] } as const
export const COLOSSUS_FOV_RANGE = { min: 44, max: 66 } as const

/** The bowl is a rounded rectangle around the pitch; every ring of it is that outline pushed out by `offset`. */
export const COLOSSUS_PITCH = { halfWidth: 15, halfDepth: 11, corner: 5 } as const
export interface BowlTier { offset:number; height:number; rows:number; depth:number; rise:number }
export const COLOSSUS_TIERS: readonly BowlTier[] = [
  { offset: 1.2, height: COLOSSUS_FLOOR_Y+1.1, rows: 16, depth: .36, rise: .26 },
  { offset: 7.8, height: COLOSSUS_FLOOR_Y+7, rows: 20, depth: .36, rise: .4 },
]
export const COLOSSUS_ROOF = { inner: 11.4, outer: 17.2, height: 13.2 } as const
export const COLOSSUS_STAGE = { radius: 3.3, top: COLOSSUS_FLOOR_Y+.6 } as const
/** Stair aisles cut the stands at this many places around the bowl. */
export const COLOSSUS_AISLES = 28
/** Corners of the bowl that carry a floodlight mast: x, lamp height, z. */
export const COLOSSUS_TOWERS: readonly Point[] = [[-27.5,19.5,-23.5],[27.5,19.5,-23.5],[-27.5,19.5,23.5],[27.5,19.5,23.5]]
export const COLOSSUS_BEAMS_PER_TOWER = 3

const REFERENCE_OFFSET = 7
/** Where `u` (0 to 1 around the bowl, from the middle of the near side) lies on the ring at `offset`, with its outward normal. */
export function colossusBowlPoint(u:number,offset:number):{x:number;z:number;nx:number;nz:number}{
  const {halfWidth:a,halfDepth:b,corner:r}=COLOSSUS_PITCH,w=a-r,h=b-r,arc=(r+REFERENCE_OFFSET)*Math.PI/2
  // Segment lengths are taken at one reference ring, so the same `u` stays on one radial line in every row.
  const spans=[w,arc,2*h,arc,2*w,arc,2*h,arc,w],total=spans.reduce((s,n)=>s+n,0)
  let at=(((u%1)+1)%1)*total,i=0
  while(i<spans.length-1&&at>spans[i]!){at-=spans[i]!;i++}
  const f=at/spans[i]!,radius=r+offset
  const straight=(x:number,z:number,nx:number,nz:number)=>({x:x+nx*radius,z:z+nz*radius,nx,nz})
  const corner=(cx:number,cz:number,from:number)=>{const angle=from-f*Math.PI/2,nx=Math.cos(angle),nz=Math.sin(angle);return {x:cx+nx*radius,z:cz+nz*radius,nx,nz}}
  switch(i){
    case 0: return straight(f*w,h,0,1)
    case 1: return corner(w,h,Math.PI/2)
    case 2: return straight(w,h-f*2*h,1,0)
    case 3: return corner(w,-h,0)
    case 4: return straight(w-f*2*w,-h,0,-1)
    case 5: return corner(-w,-h,-Math.PI/2)
    case 6: return straight(-w,-h+f*2*h,-1,0)
    case 7: return corner(-w,h,-Math.PI)
    default: return straight(-w+f*w,h,0,1)
  }
}
export function colossusBowlPerimeter(offset:number):number{
  const {halfWidth:a,halfDepth:b,corner:r}=COLOSSUS_PITCH
  return 4*(a-r)+4*(b-r)+2*Math.PI*(r+offset)
}

export const clamp01 = (n:number) => Math.max(0,Math.min(1,n))
const smooth = (t:number) => {const x=clamp01(t);return x*x*(3-2*x)}
const fract = (n:number) => n-Math.floor(n)

export interface ColossusInput { pattern:ColossusPattern; previousPattern?:ColossusPattern; blend?:number; fromWeights?:readonly number[]; phase:number; lights:number; motion:number; sweep:number; kick:number; snare:number; bass:number; mid:number; high:number; build:number; vocal:number; release:number; safety:number }

/** How much of each crowd and light effect the show is using right now. */
export interface ColossusPose {
  /** Share of the house holding a light. */
  lights:number
  /** Arms-up wave travelling round the bowl. */
  wave:number
  /** Section colour blocks that trade places on the beat. */
  stunt:number
  /** Rings of light spreading out from the stage. */
  ripple:number
  /** The whole house jumping. */
  bounce:number
  flash:number
  /** Floodlight beams: how far they open and how fast they travel. */
  beamSpread:number; beamSpeed:number; beamGain:number
}

const PROGRAMS: Readonly<Record<ColossusPattern,ColossusPose>> = {
  // Phones up and swaying: the quiet part of the night.
  lights: { lights:.95, wave:0, stunt:0, ripple:0, bounce:.08, flash:0, beamSpread:.25, beamSpeed:.12, beamGain:.45 },
  // A Mexican wave chasing round the bowl.
  wave: { lights:.45, wave:1, stunt:0, ripple:0, bounce:.1, flash:0, beamSpread:.45, beamSpeed:.3, beamGain:.65 },
  // Sections turn into colour cards that swap on every beat.
  stunt: { lights:.25, wave:0, stunt:1, ripple:0, bounce:.15, flash:0, beamSpread:.15, beamSpeed:.5, beamGain:.6 },
  // Each beat sends a ring of light out from the stage.
  ripple: { lights:.35, wave:0, stunt:.12, ripple:1, bounce:.2, flash:0, beamSpread:.7, beamSpeed:.2, beamGain:.7 },
  // Everyone off their feet.
  bounce: { lights:.6, wave:0, stunt:.35, ripple:.25, bounce:1, flash:0, beamSpread:.55, beamSpeed:.8, beamGain:.85 },
  // The drop: all of it, with the house lights flashing.
  finale: { lights:1, wave:.7, stunt:.55, ripple:.6, bounce:.8, flash:.55, beamSpread:1, beamSpeed:1, beamGain:1 },
}
const POSE_KEYS=Object.keys(PROGRAMS.lights) as (keyof ColossusPose)[]

/** Retarget from the actual in-flight mixture, so a new trigger cannot snap to a stale endpoint. */
export function colossusPatternWeights(pattern:ColossusPattern,previous:ColossusPattern,blend:number,fromWeights?:readonly number[]):number[]{
  const k=smooth(blend)
  return COLOSSUS_PATTERNS.map(({value},i)=>(1-k)*(fromWeights?.[i]??(value===previous?1:0))+(value===pattern?k:0))
}

/** The blended program, then the live music and the user's amounts on top of it. */
export function colossusShowPose(p:ColossusInput):ColossusPose {
  const weights=p.blend===undefined||p.blend>=1||!p.previousPattern
    ?COLOSSUS_PATTERNS.map(({value})=>value===p.pattern?1:0)
    :colossusPatternWeights(p.pattern,p.previousPattern,p.blend,p.fromWeights)
  const pose={...PROGRAMS.lights}
  for(const key of POSE_KEYS)pose[key]=COLOSSUS_PATTERNS.reduce((sum,{value},i)=>sum+weights[i]!*PROGRAMS[value][key],0)
  const calm=1-.3*clamp01(p.vocal),low=clamp01(p.bass),kick=clamp01(p.kick),release=clamp01(p.release),build=clamp01(p.build)
  const motion=clamp01(p.motion)*2*clamp01(p.safety),sweep=clamp01(p.sweep)*2,lights=clamp01(p.lights)*2
  return {
    lights:clamp01(lights*(pose.lights+.3*build+.4*release)),
    wave:pose.wave*motion*calm,
    stunt:clamp01(pose.stunt*calm),
    ripple:pose.ripple*(.6+.6*low+.4*kick),
    bounce:motion*calm*(pose.bounce*(.6+.5*low)+.35*kick+.5*release),
    flash:clamp01(pose.flash*(.3+kick)+release)*clamp01(p.safety),
    beamSpread:clamp01(pose.beamSpread+.35*build+.5*release),
    beamSpeed:pose.beamSpeed*sweep*clamp01(p.safety),
    beamGain:pose.beamGain*(.7+.3*clamp01(p.mid))+.25*clamp01(p.snare)+.5*release,
  }
}

/** The point on or above the pitch that one floodlight beam is aimed at. */
export function colossusBeamAim(tower:number,beam:number,pose:ColossusPose,phase:number):Point{
  const source=COLOSSUS_TOWERS[tower]!
  const t=phase*Math.PI/4*(.25+pose.beamSpeed)+tower*1.9+beam*2.3
  const open=2+pose.beamSpread*16
  // High spreads lift the beams off the pitch into the night.
  const lift=COLOSSUS_FLOOR_Y+Math.max(0,pose.beamSpread-.55)*90*(.5+.5*Math.sin(t*.7+beam))
  return [-source[0]*.18+Math.sin(t)*open,lift,-source[2]*.18+Math.cos(t*.8+tower)*open*.8]
}

/** Confetti flight: seconds since the cannons fired, or none. */
export const COLOSSUS_CONFETTI_SECONDS=11
export const colossusConfettiAlive=(age:number)=>age>=0&&age<COLOSSUS_CONFETTI_SECONDS
export const colossusWaveAngle=(phase:number)=>fract(phase/8)

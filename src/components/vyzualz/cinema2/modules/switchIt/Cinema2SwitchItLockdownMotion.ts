import type { SwitchItPose, SwitchItVisualControls } from './Cinema2SwitchItMotion'

// Region order is stable across asset reloads: left horn, right horn, upper face, lower face.
export const LOCKDOWN_REGION_COUNT = 4
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (v: number) => { const x = clamp(v); return x*x*(3-2*x) }
export function lockdownRegion(x: number, y: number): number {
  if (Math.abs(x) > .79) return x < 0 ? 0 : 1
  return y > -.19 ? 2 : 3
}

/** Presentation mapping only. All time, pattern selection and audio facts come from the existing module. */
export function resolveLockdownFrame(pose: SwitchItPose, controls: SwitchItVisualControls) {
  const [lateral, twin, peel, crown] = pose.weights
  const level = clamp(pose.reveal)
  const progression = (v: number, start: number, end: number) => smooth((v-start)/(end-start))
  const stagger: Array<[number,number]> = [ [.03,.56], [.42,.95], [.20,.77], [.31,.87] ]
  const opposed: Array<[number,number]> = [ [.02,.57], [.02,.57], [.29,.83], [.42,.96] ]
  const lowerFirst: Array<[number,number]> = [ [.27,.85], [.37,.95], [.42,.96], [.02,.59] ]
  const upperFirst: Array<[number,number]> = [ [.16,.78], [.24,.88], [.02,.49], [.42,.96] ]
  const regions = stagger.map(([a,b], i) => clamp(
    lateral*progression(level,a,b)+twin*progression(level,...opposed[i])+
    peel*progression(pose.peel,...lowerFirst[i])+
    crown*progression(Math.max(pose.crown,pose.peel),...upperFirst[i]),
  ))
  const assembly = regions.reduce((sum,v)=>sum+v,0)/LOCKDOWN_REGION_COUNT
  const impact = clamp(controls.audioFlare*3 + pose.flare*.45)
  const illumination = clamp(.025 + assembly*.79 + impact*.18 + controls.audioCrest*.22 + controls.audioGlint*.15)
  const phase = controls.particlePhase*Math.PI*2
  return { regions, assembly, impact, illumination, phase }
}

/** A structural drop reaches full possession quickly, holds, then releases over one existing cycle. */
export function sampleLockdownDrop(phase: number): SwitchItPose {
  const t=clamp(phase)
  const reveal=t<.07?.70+.30*smooth(t/.07):t<.58?1:1-smooth((t-.58)/.42)
  return { weights:[0,0,0,1], reveal, peel:reveal, crown:reveal, column:reveal, flare:Math.pow(1-clamp(t/.32),2) }
}

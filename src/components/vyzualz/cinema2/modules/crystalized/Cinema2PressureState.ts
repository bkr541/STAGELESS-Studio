/** Visual energy reservoir only. Musical facts and event envelopes are supplied by Cinema. */
export const pressureClamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value))
export interface PressureReservoir { charge: number; release: number; dropHeld: boolean }
export const emptyPressure = (): PressureReservoir => ({ charge: 0, release: 0, dropHeld: false })
export function advancePressure(previous: PressureReservoir, input: { dt: number; bass: number; energy: number; build: number; drop: number; response: number; retention: number }): PressureReservoir {
  if (input.response <= 0) return emptyPressure()
  const dt = pressureClamp(input.dt, 0, .1)
  if (!dt) return previous
  const held = input.drop > .06
  const hit = held && !previous.dropHeld
  const target = pressureClamp(input.bass * .6 + input.energy * .18 + input.build * .65)
  const tau = target > previous.charge ? .48 + input.retention * 1.6 : .65 + input.retention * 3.2
  const charge = hit ? previous.charge * .22 : previous.charge + (target - previous.charge) * (1 - Math.exp(-dt / tau))
  const release = hit ? pressureClamp(.42 + previous.charge * .58 + input.drop * .2) : previous.release * Math.exp(-dt / (.28 + input.retention * .85))
  return { charge: pressureClamp(charge), release: pressureClamp(release), dropHeld: held }
}

/** Existing persisted pattern IDs deliberately stay valid. New labels describe PRESSURE's visual programs. */
export type PressurePattern = 'prism' | 'orbit' | 'pulse' | 'cascade' | 'implosion' | 'fault-shift'
export function pressureProgram(pattern: PressurePattern, phase: number, charge: number, release: number, amount: number, index: number): number {
  const wave = .5 + .5 * Math.sin(phase * Math.PI / 4 - index * .82)
  const slow = .5 + .5 * Math.cos(phase * Math.PI / 8)
  let level: number
  switch (pattern) {
    case 'orbit': level = .12 + .25 * slow + .42 * charge; break // compression
    case 'cascade': level = .25 + .44 * wave + .48 * charge; break // expansion
    case 'pulse': level = .24 + .42 * Math.pow(wave, 5) + .25 * charge + .72 * release; break // rupture
    case 'implosion': level = .1 + .56 * Math.pow(slow, 3) + .28 * charge - .35 * release; break
    case 'fault-shift': level = .17 + .58 * Math.pow(wave, 2) + .36 * charge + .22 * release; break
    default: level = .58 + .14 * slow + .52 * charge + .26 * release // critical mass
  }
  return pressureClamp(level * amount / .65)
}

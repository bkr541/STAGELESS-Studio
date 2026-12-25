export const BEAM_LATTICE_PATTERNS=[
 {value:'reference-fan',label:'Fan Array'},
 {value:'counter-sweep',label:'Counter Sweep'},
 {value:'iris-gate',label:'Iris Gate'},
 {value:'scissor-cross',label:'Scissor Cross'},
 {value:'bank-relay',label:'Bank Relay'},
 {value:'pressure-cage',label:'Pressure Cage'},
 {value:'radial-release',label:'Radial Release'},
] as const
export type BeamLatticePattern=typeof BEAM_LATTICE_PATTERNS[number]['value']
export const BEAM_LATTICE_PATTERN_IDS=BEAM_LATTICE_PATTERNS.map(p=>p.value)
/** The four lighting groups' authored colours, in order upper, lower, right, left: four distinct hues, so the rig reads as an ensemble. */
export const BEAM_LATTICE_PALETTE=[[1,.1,.85,1],[.1,.85,1,1],[1,.85,0,1],[.4,.35,1,1]] as const

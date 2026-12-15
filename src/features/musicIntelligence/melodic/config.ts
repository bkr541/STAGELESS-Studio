/** Pinned Spotify icassp_2022 ONNX export; schema verified against the actual graph. */
export const BASIC_PITCH = Object.freeze({
  id: 'spotify-basic-pitch', version: 'icassp_2022',
  commit: 'fa5997af0a8210982619003269994a1be25eddf3',
  sha256: '2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec',
  sampleRate: 22050, samples: 43844, hop: 256, overlapFrames: 30,
  frames: 172, pitches: 88, midiOffset: 21, validFrames: 142, windowHop: 36164,
  input: 'serving_default_input_2:0',
  outputs: Object.freeze({ note: 'StatefulPartitionedCall:1', onset: 'StatefulPartitionedCall:2', contour: 'StatefulPartitionedCall:0' }),
})
// This literal is the canonical ordered configuration. Changes invalidate the sidecar only.
export const MELODIC_CONFIG = Object.freeze({ onsetThreshold: .5, frameThreshold: .25, minimumFrames: 5, energyTolerance: 11, inferOnsets: false, melodia: true,
  pcmEvidence: Object.freeze({ minimumFundamentalRatio: .04, minimumLowFundamentalRatio: .06, minimumWindowRatio: .015, maximumLowTuningDrift: 1.5, fragmentGapSec: .04, minimumBoundaryPower: 1e-7, boundaryPowerRatio: .65 }),
})
export const MELODIC_LIMITS = Object.freeze({ durationSec: 1200, sourceBytes: 256 * 1024 * 1024, notes: 100000, historySec: 2, lookaheadSec: 4, active: 64, recent: 128, upcoming: 256, events: 128, cacheRecords: 16, cacheBytes: 32 * 1024 * 1024 })

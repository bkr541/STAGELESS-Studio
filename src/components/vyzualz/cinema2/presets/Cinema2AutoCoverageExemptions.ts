/**
 * Controls Auto Performance cannot move continuously, by preset slug and parameter id, each with the reason. Everything else numeric in Master Controls,
 * Design and Effects is driven (see Cinema2AutoCoverage). Keep this short: a control belongs here only when moving it live would rebuild the scene
 * every frame, or the module reads it in a way a transient contribution cannot reach. Each is a module change waiting to be made, not a decision
 * that the music should not move it.
 */
const REBUILDS_LAYOUT = 'The module rebuilds the text layout whenever this changes, so a value that moves every frame would re-lay out the glyphs every frame.'
const REBUILDS_STRUCTURE = 'The module rebuilds the rod structure whenever this changes, so a value that moves every frame would rebuild the geometry every frame.'
const BLOCK_GEOMETRY = 'The module rebuilds the block layout whenever this changes and treats a change as a manual edit, which ends Auto Performance\'s takeover; it needs a pose-level modulation first.'

const MAPPED_BY_RULE = 'The preset maps this saved value to its targets through a choreography rule, so it has no property of its own to add to; it needs a binding first.'

export const CINEMA2_AUTO_COVERAGE_EXEMPT: Readonly<Record<string, Readonly<Record<string, string>>>> = Object.freeze({
  // TYPEPOP: a moving Block Size rebuilt the whole wall every frame, so no block ever finished a movement.
  typepop: Object.freeze({ 'typepop-letter-size': REBUILDS_LAYOUT }),
  'word-salad': Object.freeze({
    'word-salad-reactivity': 'User-owned gain; zero must remove all musical contributions.',
    'word-salad-letter-spacing': REBUILDS_LAYOUT,
    'word-salad-size': 'User-owned framing inside the camera-safe envelope.',
    'word-salad-line-spacing': 'User-owned separation of independently authored text lanes.',
    'word-salad-text-scale': 'User-owned letter fit and readability on curved surfaces.',
  }),
  graviton: Object.freeze({
    'graviton-reactivity': 'User-owned musical gain.',
    ...Object.fromEntries(['tracking','word-spacing','glyph-scale'].map(name => [`graviton-${name}`, 'Authored font layout; modulation would move the typography every frame.'])),
  }),
  afterburn: Object.freeze({
    'afterburn-reactivity': 'User-owned musical gain; never self-modulated.',
    ...Object.fromEntries(['tracking','word-spacing','glyph-scale','thickness','bevel'].map(name => [`afterburn-${name}`, 'Authored font layout or extrusion; continuous changes would rebuild glyph geometry.'])),
  }),
  // FINAL BOSS: Auto Performance drives the look and the pattern choice. The controls below are not moved continuously by the music.
  'final-boss': Object.freeze({
    'final-boss-music-reactivity': 'User-owned strength of the music response; never self-modulated.',
    'final-boss-player-scale': 'Authored framing: the robot, its cannon socket and the beam origin are placed from this size; a continuous drive would slide the muzzle off the beam.',
    'final-boss-boss-scale': 'Authored framing: the boss core, its armor plates and the beam target are placed from this size.',
    'final-boss-impact-flash': 'Flash safety: the user\'s own ceiling on the localized flashes; Auto Performance must never raise it.',
    'final-boss-projectile-amount': 'A diamond count (one to three) decided per volley; a continuous drive would change the fight, not the look.',
  }),
  'lil-boy': Object.freeze({
    'lil-boy-reactivity': 'User-owned strength of shared musical and mood contributions; never self-modulated.',
  }),
  backrooms: Object.freeze({
    'backrooms-reactivity': 'User-owned strength of musical and mood contributions; never self-modulated.',
    'backrooms-head-bob': 'User-owned comfort setting for walking head movement; never increased automatically.',
  }),
  'brain-drain': Object.freeze({
    'brain-drain-reactivity': 'User-owned strength of musical contributions; never self-modulated.',
    'brain-drain-model-scale': 'Authored hero framing; continuous scaling changes body and core alignment with the cable crown.',
  }),
  optical: Object.freeze({
    'optical-reactivity': 'User-owned strength of shared choreography and mood drives; never self-modulated.',
    'optical-sectors': 'Discrete mirror topology; continuous interpolation would pop between angular sector counts.',
  }),
  ...Object.fromEntries(['form', 'shatter', 'dust', 'hologram', 'slices', 'voxel'].map(kind => {
    const prefix = `user-model-${kind}`
    return [prefix, Object.freeze({
      [`${prefix}-reactivity`]: 'User-owned musical and mood strength; never self-modulated.',
      [`${prefix}-model-scale`]: 'User-owned model framing.',
      [`${prefix}-model-yaw`]: 'User-owned model orientation.',
      [`${prefix}-camera-zoom`]: 'User-owned inspection framing.',
      ...(kind === 'dust' ? { [`${prefix}-dust-density`]: 'User-owned particle density and performance budget.' } : {}),
    })]
  })),
  opendecks: Object.freeze({
    'opendecks-reactivity': 'User-owned musical gain; never self-modulated.',
  }),
  interface: Object.freeze({
    'interface-reactivity':'User-owned musical gain.',
    'interface-flash-accents':'User-owned flash safety limit.',
  }),
  'arc-angel': Object.freeze({
    'arc-angel-reactivity':'User-owned strength of all musical contributions.',
    'arc-angel-model-scale':'User-owned framing within the safe animated model envelope.',
    'arc-angel-flash-accents':'User-owned flash safety limit.',
  }),
  spectrum: Object.freeze({
    'spectrum-reactivity': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-arena-radius': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-display-height': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-bay-gap': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-scale': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-x': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-y': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-rotation': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-opacity': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-media-brightness': 'User-owned alignment, media presentation or modulation authority.',
    'spectrum-transition': 'User-owned alignment, media presentation or modulation authority.',
  }),
  fracture: Object.freeze({
    'fracture-debris-density': 'User-owned environment density and performance budget.',
    'fracture-reactivity': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-crack-width': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-shard-thickness': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-reassembly-time': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-scale': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-x': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-y': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-rotation': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-opacity': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-media-brightness': 'User-owned physical geometry, presentation or modulation authority.',
    'fracture-transition': 'User-owned physical geometry, presentation or modulation authority.',
  }),
  refraction: Object.freeze({
    'refraction-reactivity': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-prism-depth': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-bevel': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-spacing': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-scale': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-x': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-y': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-rotation': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-opacity': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-media-brightness': 'User-owned media presentation, physical alignment or modulation authority.',
    'refraction-transition': 'User-owned media presentation, physical alignment or modulation authority.',
  }),
  mosaic: Object.freeze({
    ...Object.fromEntries(['radial-groups','radial-bands','aperture-radius','central-opening','suspension-height','formation-transition'].map(key=>[`mosaic-${key}`, 'User-owned geometry, topology or transition timing.'])),
    'mosaic-reactivity': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-gap': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-thickness': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-frame-width': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-scale': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-x': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-y': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-rotation': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-opacity': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-media-brightness': 'User-owned media presentation, physical alignment or modulation authority.',
    'mosaic-transition': 'User-owned media presentation, physical alignment or modulation authority.',
  }),
  colossus: Object.freeze({
    'colossus-reactivity': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-scale': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-x': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-y': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-z': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-yaw': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-pitch': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'colossus-model-roll': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
  }),
  monument: Object.freeze({
    'monument-reactivity': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-scale': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-x': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-y': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-z': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-yaw': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-pitch': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-model-roll': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-text-depth': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-bevel': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-letter-spacing': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-line-spacing': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-pedestal-height': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
    'monument-hall-depth': 'Authored geometry, fit, typography or modulation authority; never changed by Auto Performance.',
  }),
  haumea: Object.freeze({
    'haumea-reactivity': 'User-owned strength of the shared choreography, not an automation target.',
    'haumea-ring-size': 'Fixed perspective point size preserves the source ring readability.',
  }),
  'crystal-dust': Object.freeze({
    'crystal-dust-reactivity': 'User-owned modulation authority.',
    'crystal-dust-model-scale': 'User-owned model fit.',
    'crystal-dust-model-yaw': 'User-owned model alignment.',
    'crystal-dust-clearance': 'User-owned minimum model clearance.',
    'crystal-dust-beat-snap': 'User-owned rotation feel.',
    'crystal-dust-outline-width': 'User-owned outline thickness.',
  }),
  'gravity-field': Object.freeze({
    'gravity-field-reactivity': 'User-owned modulation authority.',
    'gravity-field-model-scale': 'User-owned model fit.',
    'gravity-field-model-yaw': 'User-owned model alignment.',
    'gravity-field-clearance': 'User-owned minimum model clearance.',
  }),
  'ion-field': Object.freeze({
    'ion-field-reactivity': 'User-owned modulation authority; never changed by Auto Performance.',
    'ion-field-model-scale': 'User-owned fit; never changed by Auto Performance.',
    'ion-field-model-yaw': 'User-owned alignment; never changed by Auto Performance.',
    'ion-field-arc-intensity': 'Flash-safety brightness limit; never raised by Auto Performance.',
    'ion-field-key-light': 'Authored key light; Auto Performance moves rim, fog and arcs instead.',
    'ion-field-under-light': 'Authored underlight; never modulated.',
  }),
  crossvault: Object.freeze(Object.fromEntries(['reactivity','model-scale','model-x','model-y','etch-depth','shell-clearance'].map(key=>[`crossvault-${key}`, 'User-owned stationary front etching, fit, clearance or camera base; never automatically modulated.']))),
  exoskeleton: Object.freeze({
    'exoskeleton-reactivity': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-scale': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-x': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-y': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-z': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-yaw': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-pitch': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-model-roll': 'User-owned fit, alignment or modulation authority; never changed by Auto Performance.',
    'exoskeleton-shell-clearance': 'Authored shell fit and separation; never modulated.',
    'exoskeleton-plate-thickness': 'Authored shell fit and separation; never modulated.',
    'exoskeleton-seam-gap': 'Authored shell fit and separation; never modulated.',
    'exoskeleton-front-aperture': 'Authored shell fit and separation; never modulated.',
  }),
  allstar: Object.freeze({
    'allstar-tunnel-width': 'Changing the physical corridor radius during a recycled segment pass breaks the fixed architectural framing.',
    'allstar-tunnel-depth': 'Changing segment spacing changes the recycling period and causes a discontinuous spatial jump.',
    'allstar-frame-thickness': 'Fixed architectural rib dimensions are authored geometry.',
    'allstar-structural-detail': 'Crosses the threshold for recruiting additional structural parts.',
    'allstar-surface-roughness': 'Authored material finish must remain constant.',
    'allstar-geometry-layers': 'Discrete capacity; live count changes can pop in or remove depth layers.',
    'allstar-geometric-separation': 'Changing the recycling period jumps the independent outlines in depth.',
    'allstar-geometry-thickness': 'Fixed physical thickness of the authored light bars.',
    'allstar-reactivity': 'User-owned strength of the shared choreography, not an automation target.',
  }),
  purity: Object.freeze({
    'purity-tunnel-width': 'Physical corridor widths must preserve route clearance.',
    'purity-tunnel-depth': 'Stationary installation spacing is a structural layout control.',
    'purity-frame-thickness': 'Fixed architectural rib dimensions are authored geometry.',
    'purity-acceleration': 'User-owned gait response and comfort.',
    'purity-corner-anticipation': 'User-owned navigation comfort.',
    'purity-head-bob': 'User-owned motion comfort.',
    'purity-reactivity': 'User-owned strength of the shared choreography, not an automation target.',
  }),
  blockshift: Object.freeze({
    'blockshift-block-size': BLOCK_GEOMETRY, 'blockshift-spread': BLOCK_GEOMETRY, 'blockshift-depth': BLOCK_GEOMETRY, 'blockshift-rotation-range': BLOCK_GEOMETRY,
  }),
  'particle-dust': Object.freeze({ 'particle-dust-tracking': REBUILDS_LAYOUT, 'particle-dust-line-spacing': REBUILDS_LAYOUT, 'particle-dust-glyph-scale': REBUILDS_LAYOUT }),
  'say-it': Object.freeze({ 'say-it-tracking': REBUILDS_LAYOUT, 'say-it-line-spacing': REBUILDS_LAYOUT, 'say-it-glyph-scale': REBUILDS_LAYOUT }),
  orbital: Object.freeze({ 'orbital-tracking': REBUILDS_LAYOUT, 'orbital-line-spacing': REBUILDS_LAYOUT, 'orbital-glyph-scale': REBUILDS_LAYOUT }),
  submerge: Object.freeze({ 'submerge-tracking': REBUILDS_LAYOUT, 'submerge-line-spacing': REBUILDS_LAYOUT, 'submerge-glyph-scale': REBUILDS_LAYOUT }),
  'neon-forest': Object.freeze({ 'neon-forest-light-strength': MAPPED_BY_RULE, 'neon-forest-fog-density': MAPPED_BY_RULE }),
  psylo: Object.freeze({ 'psylo-light-strength': MAPPED_BY_RULE, 'psylo-fog-density': MAPPED_BY_RULE }),
  'atl-hoe': Object.freeze({ 'atl-hoe-city-atmosphere': MAPPED_BY_RULE }),
  canopy: Object.freeze({
    // Legacy rod controls are hidden. The IRIS base pose and transition easing remain user authored.
    'canopy-aperture-size': REBUILDS_STRUCTURE, 'canopy-panel-inclination': REBUILDS_STRUCTURE,
    'canopy-transition-smoothness': 'User-owned mechanical transition easing.',
  }),
})

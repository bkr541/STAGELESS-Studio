import type { Cinema2NativePresetManifest, Cinema2ParameterManifest } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY } from '../parameters/Cinema2FollowerParameters'

/**
 * One scene-wide slider: Master Intensity. A scene's separate reactivity slider (under any of its names) leaves the panel and its value
 * follows Master Intensity in proportion, so the authored defaults look and react exactly as before. A main slider called just
 * "Intensity" takes the standard name, as does "Exposure" where it is the only brightness slider beside a reactivity slider. A scene
 * whose only such slider is its reactivity one has that slider renamed, and a scene listed below names its own. The ids are unchanged, so every binding, rule and
 * saved Master Intensity still works.
 */
const REACTIVITY_LABEL = /^(((music|audio|master) )?reactivity|reactive strength)$/i
const MASTER_LABEL = /^master intensity$/i
const PLAIN_INTENSITY_LABEL = /^intensity$/i
const EXPOSURE_LABEL = /^exposure$/i
export const CINEMA2_MASTER_INTENSITY_LABEL = 'Master Intensity'
/** Further sliders, by scene, that also follow Master Intensity: the transient and drop strengths that are no longer set on their own. */
export const CINEMA2_SCENE_MASTER_FOLLOWERS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  'atl-hoe': ['atl-hoe-transient-reaction', 'atl-hoe-drop-reaction'],
  'centrifuge': ['centrifuge-drop-intensity'],
  'circuit-breaker': ['circuit-breaker-drop-intensity'],
  'colossus': ['colossus-drop-release'],
  'conduit': ['conduit-drop-intensity'],
  'depth': ['depth-drop-intensity'],
  'everywhere': ['everywhere-camera-impact'],
  'substation': ['substation-drop-intensity'],
})
/** Scenes whose main slider goes by a name of its own: the parameter that becomes Master Intensity. */
export const CINEMA2_SCENE_MASTER_PARAMETERS: Readonly<Record<string, string>> = Object.freeze({
  'corridor': 'corridor-motion',
  'everywhere': 'everywhere-motion',
  'goonz-corridor': 'corridor-motion',
  'livewire': 'livewire-motion',
  'orbital': 'orbital-motion',
  'particle-dust': 'particle-dust-motion',
  'say-it': 'say-it-motion',
  'submerge': 'submerge-motion',
  'transit': 'transit-motion',
})
const REACTION_NOTE = 'Also sets how strongly the scene reacts to the music.'

const isMasterSlider = (parameter: Readonly<Cinema2ParameterManifest>): boolean =>
  parameter.type === 'float' && parameter.designParentGroup === 'master-controls' && parameter.exposure !== 'hidden'

export function withCinema2MasterIntensity(manifest: Readonly<Cinema2NativePresetManifest>): Readonly<Cinema2NativePresetManifest> {
  const parameters = manifest.parameters ?? []
  const find = (label: RegExp) => parameters.find(item => isMasterSlider(item) && label.test(item.label))
  const reactivity = find(REACTIVITY_LABEL)
  const scene = String(manifest.id).replace('drmvyz.cinema2.', '')
  const named = CINEMA2_SCENE_MASTER_PARAMETERS[scene]
  const master = named
    ? parameters.find(item => String(item.id) === named)
    : find(MASTER_LABEL) ?? find(PLAIN_INTENSITY_LABEL) ?? (reactivity ? find(EXPOSURE_LABEL) ?? reactivity : undefined)
  if (!master) return manifest

  const listed: readonly string[] = CINEMA2_SCENE_MASTER_FOLLOWERS[scene] ?? []
  const followers = new Set(parameters
    .filter(item => item.id !== master.id && (listed.includes(String(item.id)) || (isMasterSlider(item) && REACTIVITY_LABEL.test(item.label))))
    .map(item => item.id))
  if (followers.size === 0 && MASTER_LABEL.test(master.label)) return manifest

  return Object.freeze({
    ...manifest,
    parameters: Object.freeze(parameters.map(item => {
      if (item.id === master.id) {
        // Said wherever the slider sets the reaction: through a follower, or as the strength of the scene's own music rules.
        const reacts = followers.size > 0 || (named != null && (manifest.choreography?.rules ?? []).some(rule => rule.strengthParameter?.$ref === item.id))
        const description = reacts ? [item.description, REACTION_NOTE].filter(Boolean).join(' ') : item.description
        return Object.freeze({ ...item, label: CINEMA2_MASTER_INTENSITY_LABEL, ...(description ? { description } : {}) })
      }
      if (!followers.has(item.id)) return item
      return Object.freeze({
        ...item,
        exposure: 'hidden' as const,
        metadata: Object.freeze({ ...(item.metadata ?? {}), [CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY]: String(master.id) }),
      })
    })),
  })
}

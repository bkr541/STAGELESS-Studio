import { cinema2StableId, type Cinema2NativePresetManifest, type Cinema2ParameterId, type Cinema2ParameterManifest } from '../contracts/Cinema2NativePresetManifest'
import { CINEMA2_CAMERA_IMPACT_METADATA_KEY } from '../parameters/Cinema2CameraImpact'
import { CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY } from '../parameters/Cinema2FollowerParameters'

/**
 * One camera punch control: a Camera Impact toggle. The toggles once called "Zoom on Kick", "Kick Zoom" and "Camera Impacts" take the name and keep
 * their ids. A "Camera Impact" slider leaves the panel behind a new toggle: on keeps the scene's authored strength, off is none. Either way
 * Auto Performance sets how hard it hits (see Cinema2CameraImpact), so the slider is no longer needed.
 */
export const CINEMA2_CAMERA_IMPACT_LABEL = 'Camera Impact'
const IMPACT_TOGGLE_LABEL = /^(zoom on kick|kick zoom|camera impacts?)$/i
const AUTO_NOTE = 'While Auto Performance is on, the music sets how hard it hits.'

const described = (description: string | undefined): string => [description, AUTO_NOTE].filter(Boolean).join(' ')
const marked = (parameter: Readonly<Cinema2ParameterManifest>) => Object.freeze({ ...(parameter.metadata ?? {}), [CINEMA2_CAMERA_IMPACT_METADATA_KEY]: true })

export function withCinema2CameraImpact(manifest: Readonly<Cinema2NativePresetManifest>): Readonly<Cinema2NativePresetManifest> {
  const parameters = manifest.parameters ?? []
  const isImpact = (item: Readonly<Cinema2ParameterManifest>) => item.exposure !== 'hidden' && IMPACT_TOGGLE_LABEL.test(item.label)
    && (item.type === 'boolean' || item.type === 'float')
  if (!parameters.some(isImpact)) return manifest

  return Object.freeze({
    ...manifest,
    parameters: Object.freeze(parameters.flatMap((item): Cinema2ParameterManifest[] => {
      if (!isImpact(item)) return [item]
      if (item.type === 'boolean') {
        return [Object.freeze({ ...item, label: CINEMA2_CAMERA_IMPACT_LABEL, description: described(item.description), metadata: marked(item) })]
      }
      const toggleId = cinema2StableId<Cinema2ParameterId>(`${item.id}-enabled`)
      const { min: _min, max: _max, step: _step, unit: _unit, ...shared } = item
      const toggle: Cinema2ParameterManifest = Object.freeze({
        ...shared, id: toggleId, label: CINEMA2_CAMERA_IMPACT_LABEL, type: 'boolean', defaultValue: true,
        description: described(item.description), metadata: marked(item),
      })
      const strength: Cinema2ParameterManifest = Object.freeze({
        ...item, exposure: 'hidden', metadata: Object.freeze({ ...(item.metadata ?? {}), [CINEMA2_FOLLOWS_PARAMETER_METADATA_KEY]: String(toggleId) }),
      })
      return [toggle, strength]
    })),
  })
}

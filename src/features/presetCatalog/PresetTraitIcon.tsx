import worldIcon from '../../assets/preset-trait-icons/3dworld.svg'
import shaderIcon from '../../assets/preset-trait-icons/shader.svg'
import modelIcon from '../../assets/preset-trait-icons/3dmodel.svg'
import textIcon from '../../assets/preset-trait-icons/text.svg'
import mediaIcon from '../../assets/preset-trait-icons/custommedia.svg'
import lyricIcon from '../../assets/preset-trait-icons/lyricreactive.svg'

/** Stable icon keys from the Traits catalog (migration 0074); artwork is the supplied SVGs, matched in weight. */
export const PRESET_TRAIT_ICONS: Readonly<Record<string, { src: string; label: string }>> = Object.freeze({
  'trait-world': { src: worldIcon, label: '3D World' },
  'trait-3d-world': { src: worldIcon, label: '3D World' },
  'trait-shader': { src: shaderIcon, label: 'Shader' },
  'trait-model': { src: modelIcon, label: 'Custom 3D Model' },
  'trait-custom-3d-model': { src: modelIcon, label: 'Custom 3D Model' },
  'trait-text': { src: textIcon, label: 'Custom Text' },
  'trait-custom-text': { src: textIcon, label: 'Custom Text' },
  'trait-media': { src: mediaIcon, label: 'Custom Media' },
  'trait-custom-media': { src: mediaIcon, label: 'Custom Media' },
  'trait-lyrics': { src: lyricIcon, label: 'Lyric Reactive' },
  'trait-lyric-reactive': { src: lyricIcon, label: 'Lyric Reactive' },
})

/** Older/renamed catalog rows can retain an icon key without artwork. Keep a supported explicit key;
 * otherwise resolve a supplied icon from the current trait name without rewriting the saved catalog. */
export function resolvePresetTraitIcon(iconKey: string, label?: string) {
  const key = iconKey.trim()
  if (Object.hasOwn(PRESET_TRAIT_ICONS, key)) return PRESET_TRAIT_ICONS[key]
  const namedKey = `trait-${label?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? ''}`
  return Object.hasOwn(PRESET_TRAIT_ICONS, namedKey) ? PRESET_TRAIT_ICONS[namedKey] : undefined
}

/** Shares the scene engine badge's exact wrapper, image dimensions and neutral white treatment. */
export function PresetTraitIcon({ iconKey, label }: { iconKey: string; label?: string }) {
  const icon = resolvePresetTraitIcon(iconKey, label)
  if (!icon) return null
  const name = label ?? icon.label
  return <span className="rv-preset-engine-badge preset-trait-icon" data-preset-trait-icon={iconKey} title={name}>
    <img src={icon.src} alt={name} draggable={false} />
  </span>
}

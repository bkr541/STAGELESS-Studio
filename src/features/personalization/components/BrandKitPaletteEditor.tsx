import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { PaletteColorRow } from '../../../components/vyzualz/react/ReactControlRows'
import type { BrandPalette, BrandPaletteRole } from '../BrandKitTypes'
import { BRAND_PALETTE_ROLES } from '../BrandKitTypes'
import { contrastRatio } from '../paletteColorSpace'

export const BRAND_PALETTE_ROLE_LABELS: Record<BrandPaletteRole, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  accent: 'Accent',
  background: 'Background',
  highlight: 'Highlight',
  text: 'Text',
}

/** Readability checks, shown as supporting text under the color they concern. */
const CONTRAST_CHECKS: Partial<Record<BrandPaletteRole, number>> = { text: 4.5, highlight: 3, primary: 2.25 }

function contrastAdvice(role: BrandPaletteRole, palette: BrandPalette): string | undefined {
  const threshold = CONTRAST_CHECKS[role]
  if (threshold === undefined) return undefined
  const ratio = contrastRatio(palette[role], palette.background)
  if (ratio >= threshold) return undefined
  return `Contrast on the background is ${ratio.toFixed(1)}:1. It may be difficult to read on stage displays.`
}

function PaletteField({ role, value, resetValue, description, onChange }: {
  role: BrandPaletteRole
  value: string
  resetValue: string
  description?: string
  onChange: (value: string) => void
}) {
  return <div className="bk-palette-field">
    <PaletteColorRow label={BRAND_PALETTE_ROLE_LABELS[role]} value={value} onChange={onChange} description={description} />
    <IconChipButton onClick={() => onChange(resetValue)} aria-label={`Reset ${BRAND_PALETTE_ROLE_LABELS[role]} color`} title={`Reset ${BRAND_PALETTE_ROLE_LABELS[role]} color`} icon={<AppIcon kind="undo" size={16} />} />
  </div>
}

export function BrandKitPaletteEditor({ palette, resetPalette, onChange, compact = false }: {
  palette: BrandPalette
  resetPalette: BrandPalette
  onChange: (palette: BrandPalette) => void
  /** An engine's own palette: readability advice applies to the kit's palette only. */
  compact?: boolean
}) {
  return (
    <div className="bk-palette-grid">
      {BRAND_PALETTE_ROLES.map(role => (
        <PaletteField
          key={role}
          role={role}
          value={palette[role]}
          resetValue={resetPalette[role]}
          description={compact ? undefined : contrastAdvice(role, palette)}
          onChange={value => onChange({ ...palette, [role]: value })}
        />
      ))}
    </div>
  )
}

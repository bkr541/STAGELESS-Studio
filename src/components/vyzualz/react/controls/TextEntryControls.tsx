import type { ReactNode } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { IconChipButton } from './IconChipButton'

/**
 * The Source tab's Input group pieces for a growing list of typed text (Sound Drawing XY, Cinema 2.0 text presets): an entry whose remove button sits
 * inside its text field, and the centered + button that adds the next entry.
 */
export function RemovableTextEntry({ children, removeLabel, onRemove }: { children: ReactNode; removeLabel: string; onRemove: () => void }) {
  return (
    <div className="rv-text-entry">
      {children}
      <IconChipButton className="rv-text-entry-remove" aria-label={removeLabel} title="Clear and remove text input" onClick={onRemove}>
        <AppIcon kind="close" size={14} />
      </IconChipButton>
    </div>
  )
}

export function AddTextEntryButton({ label, title, disabled, onAdd }: { label: string; title: string; disabled: boolean; onAdd: () => void }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <IconChipButton aria-label={label} title={title} disabled={disabled} onClick={onAdd}>
        <AppIcon kind="plus" size={16} />
      </IconChipButton>
    </div>
  )
}

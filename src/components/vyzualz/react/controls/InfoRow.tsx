import { TextAreaRow, TextInputRow } from '../ReactControlRows'

/** How an info value reads: booleans as Yes / No, null as None, undefined as Not set. */
export function infoValue(value: unknown): string {
  if (value === null) return 'None'
  if (value === undefined) return 'Not set'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'function') return 'Runtime function'
  return String(value)
}

const NOOP = () => undefined

/**
 * One read-only info field: the shared label-above-value row used by the right-window Info groups (Scene Manager's Scene
 * Info, Track Manager's Track Info). `wide` spans both columns of `.pmv-info-grid`; long wide values become a two-row text area.
 */
export function InfoRow({ label, value, wide = false }: { label: string; value: unknown; wide?: boolean }) {
  const text = infoValue(value)
  return (
    <div className={wide ? 'pmv-info-wide' : undefined}>
      {wide && text.length > 48
        ? <TextAreaRow label={label} value={text} onChange={NOOP} readOnly rows={2} />
        : <TextInputRow label={label} value={text} onChange={NOOP} readOnly maxLength={400} />}
    </div>
  )
}

import type { RekordboxLinkState } from '../../../../features/stagelessLink/rekordboxLinkStore'

export const DASH = '—'
export const NO_TIME = '--:--.-'
export const clock = (seconds: number) => {
  const total = Math.max(0, seconds), m = Math.floor(total / 60), s = total - m * 60
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`
}
export const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}%`
export const fixed = (value: number | null | undefined) => (value === null || value === undefined ? DASH : value.toFixed(2))
export const level = (value: number | null | undefined) => (value === null || value === undefined ? DASH : String(Math.round(value * 10) / 10))
export const onOff = (value: boolean | null | undefined) => (value === null || value === undefined ? DASH : value ? 'ON' : 'OFF')

export function linkStatusText(link: RekordboxLinkState): string {
  return link.status === 'connected'
    ? `Rekordbox connected${link.readMs !== null ? ` · read ${link.readMs} ms` : ''}`
    : link.status === 'starting' ? 'Connecting…' : link.message ?? 'Not connected'
}

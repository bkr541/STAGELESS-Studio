import { sanitizeCinema2SayItText, type Cinema2SayItTextInput } from '../sayIt/Cinema2SayItTextLayout'

/** Shared by the inspector and renderer, including the existing input limits. */
export function livewireTextGroups(input: Cinema2SayItTextInput, lineMode: unknown): readonly string[] {
  const active = lineMode === 'one' ? [input.line1] : [input.line1, input.line2]
  if (!active.some(value => typeof value === 'string' && value.trim())) return ['LIVEWIRE']
  const { lines } = sanitizeCinema2SayItText(input, lineMode === 'one' ? 1 : 2)
  if (lines.length > 1) return lines
  const line = lines[0] ?? 'LIVEWIRE'
  const match = /^(\S+)\s+(.+)$/.exec(line)
  return match ? [match[1]!, match[2]!] : [line]
}

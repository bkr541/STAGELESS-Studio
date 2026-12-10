import { cinema2StableId, type Cinema2ModuleTypeId } from '../../contracts/Cinema2NativePresetManifest'

export const CINEMA2_WORD_SALAD_MODULE_TYPE_ID = cinema2StableId<Cinema2ModuleTypeId>('word-salad-native')
export const WORD_SALAD_PATTERNS = [
  { value: 'globe', label: 'Warped Globe' },
  { value: 'halo', label: 'Halo Cage' },
  { value: 'ribbons', label: 'Nested Ribbons' },
  { value: 'wave', label: 'Letter Wave' },
  { value: 'helix', label: 'Double Helix' },
  { value: 'vortex', label: 'Text Vortex' },
] as const
export type WordSaladPattern = typeof WORD_SALAD_PATTERNS[number]['value']
export const WORD_SALAD_PALETTE = {
  background: [0, 0, 0, 1], primary: [1, 1, 1, 1], secondary: [1, 1, 1, 1], accent: [1, 1, 1, 1],
} as const
export const WORD_SALAD_MAX_LINE = 48
export const WORD_SALAD_MAX_TOTAL = 144
export const wordSaladLineCount = (mode: unknown) => mode === 'three' ? 3 : mode === 'two' ? 2 : 1

/** Keep source indices stable: a blank active line does not reassign the other lines' palette roles. */
export function wordSaladLines(values: readonly unknown[], mode: unknown): { text: string; index: number }[] {
  return values.slice(0, wordSaladLineCount(mode)).map((value, index) => ({
    text: typeof value === 'string' ? value.normalize('NFC').replace(/[\r\n\t]/g, ' ').trim() : '', index,
  })).filter(line => line.text.length > 0)
}

export function wordSaladTextError(lines: readonly string[]): string | null {
  if (!lines.some(line => line.trim())) return 'Enter at least one text message.'
  if (lines.some(line => Array.from(line).length > WORD_SALAD_MAX_LINE)
    || lines.reduce((count, line) => count + Array.from(line).length, 0) > WORD_SALAD_MAX_TOTAL) {
    return 'WORD SALAD supports up to 48 characters per line and 144 characters total.'
  }
  if (lines.some(line => /[^\x20-\x7e\u00a0-\u00ff]/u.test(line.normalize('NFC')))) {
    return 'WORD SALAD supports Latin letters, numbers and Latin punctuation. Unsupported characters are shown as ?.'
  }
  return null
}

/** Zero motion is a hard stop; multiplying by zero cannot be undone by audio or mood. */
export function wordSaladMotion(motion: number, energy: number, vocal: number): number {
  return motion * (1 + .22 * energy) * (1 - .18 * vocal)
}

/** Fit shader-displaced wave bounds to the fixed camera's square safe aperture (portrait uses the shared minAspect fit). */
export function wordSaladWaveFit(size: number, xBound: number, glyphHeight: number, lineCount: number,
  lineSpacing: number, motion: number, spread: number, textScale: number): number {
  const depth = (1.2 + spread) * motion
  const yBound = Math.max(0, lineCount - 1) * .65 * lineSpacing + depth + glyphHeight * .5 * textScale + .25 * motion
  const halfTan = Math.tan(42 * Math.PI / 360)
  const aperture = 11.8 * halfTan * .90
  return Math.min(size, aperture / Math.max(.01, xBound + depth * halfTan, yBound + depth * halfTan))
}

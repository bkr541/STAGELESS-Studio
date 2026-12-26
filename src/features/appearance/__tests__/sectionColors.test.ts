/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_SECTION_TYPES, resolveSectionColor, SECTION_COLOR_PRESETS, useSectionColorStore } from '../sectionColors'

afterEach(() => useSectionColorStore.setState({ typeColors: {}, names: [], changedAt: null }))

const store = () => useSectionColorStore.getState()

describe('Track Section colors', () => {
  it('draws STAGELESS sections in their default color until the user changes it', () => {
    expect(resolveSectionColor({ type: 'drop', label: 'Drop 8' })).toBe('#c0314a')
    expect(resolveSectionColor({ type: 'preDrop', label: 'Pre-Drop' })).toBe('#f0a060')
    store().setTypeColor('drop', '#112233')
    expect(resolveSectionColor({ type: 'drop', label: 'Drop 8' })).toBe('#112233')
    store().resetTypeColor('drop')
    expect(resolveSectionColor({ type: 'drop', label: 'Drop 8' })).toBe('#c0314a')
  })

  it('lets a section name decide the color, whatever the section type', () => {
    expect(store().addName('Vocal', '#ff00ff')).toBe(true)
    for (const label of ['Vocal', 'vocal 2', ' VOCAL-3 ']) expect(resolveSectionColor({ type: 'verse', label })).toBe('#ff00ff')
    expect(resolveSectionColor({ type: 'unknown', label: 'Drop' })).toBe('#c0314a')
    expect(resolveSectionColor({ type: 'verse', label: 'Something else' })).toBe('#4ac7db')
    expect(resolveSectionColor({ type: 'unknown', label: 'Section 5' })).toBe('#6a7a8a')
  })

  it('prefers a numbered name of its own over the unnumbered one', () => {
    store().addName('Vocal', '#111111')
    store().addName('Vocal 2', '#222222')
    expect(resolveSectionColor({ type: 'verse', label: 'Vocal 2' })).toBe('#222222')
    expect(resolveSectionColor({ type: 'verse', label: 'Vocal 4' })).toBe('#111111')
  })

  it('refuses empty, repeated and built-in names', () => {
    expect(store().addName('Vocal', '#111111')).toBe(true)
    for (const name of ['', '  ', 'vocal', 'drop', 'Pre Drop']) expect(store().addName(name, '#222222')).toBe(false)
    expect(store().names).toHaveLength(1)
  })

  it('keeps a STAGELESS row in charge of its own name', () => {
    store().addName('Vocal', '#111111')
    store().updateName(store().names[0].id, { name: 'Drop' })
    expect(resolveSectionColor({ type: 'drop', label: 'Drop' })).toBe('#c0314a')
  })

  it('offers 64 different preset colors, every default among them', () => {
    expect(SECTION_COLOR_PRESETS).toHaveLength(64)
    expect(new Set(SECTION_COLOR_PRESETS).size).toBe(64)
    for (const entry of DEFAULT_SECTION_TYPES) expect(SECTION_COLOR_PRESETS).toContain(entry.color)
  })
})

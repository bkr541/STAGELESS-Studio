import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./PerformanceManagerView.tsx', import.meta.url), 'utf8')

describe('Performance Manager workspace tabs', () => {
  it('centers the single Engine tab without empty placeholder tabs', () => {
    const leftTabs = source.match(/<RailTabs[^\n]*ariaLabel="Performance Manager library tabs"[^\n]*\/>/)?.[0]
    expect(leftTabs).toBeDefined()
    expect(leftTabs).toContain("{ id: 'engine', label: 'ENGINE' }")
    expect(leftTabs).not.toContain("placeholder")
  })
})

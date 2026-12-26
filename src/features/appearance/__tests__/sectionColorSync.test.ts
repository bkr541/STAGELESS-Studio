/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SectionColorSettings } from '../sectionColors'

const account = vi.hoisted(() => ({ settings: null as SectionColorSettings | null, error: null as string | null, saves: 0 }))
vi.mock('../sectionColorsDb', () => ({
  readSectionColors: vi.fn(async () => ({ settings: account.settings, error: account.error })),
  saveSectionColors: vi.fn(async (_userId: string, settings: SectionColorSettings) => {
    account.settings = settings
    account.saves += 1
    return { error: null }
  }),
}))

import { useSectionColorStore } from '../sectionColors'
import { useSectionColorSync } from '../sectionColorSync'

const local = () => useSectionColorStore.getState()
const sync = () => useSectionColorSync.getState()
const colors = (color: string, changedAt: string): SectionColorSettings => ({ typeColors: { drop: color }, names: [], changedAt })

beforeEach(() => {
  sync().clearForSignedOut()
  useSectionColorStore.setState({ typeColors: {}, names: [], changedAt: null })
  Object.assign(account, { settings: null, error: null, saves: 0 })
})

describe('Track Section color sync', () => {
  it('gives a new device the colors saved on the account', async () => {
    account.settings = colors('#111111', '2026-01-01T00:00:00.000Z')
    await sync().initializeForUser('u1')
    expect(local().typeColors.drop).toBe('#111111')
    expect(account.saves).toBe(0)
  })

  it('uploads an edit made on this device', async () => {
    vi.useFakeTimers()
    await sync().initializeForUser('u1')
    local().addName('Vocal', '#222222')
    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()
    expect(account.settings?.names.map(entry => entry.name)).toEqual(['Vocal'])
  })

  it('takes a later change from another session, and uploads a later change made offline', async () => {
    account.settings = colors('#111111', '2026-01-01T00:00:00.000Z')
    await sync().initializeForUser('u1')
    account.settings = colors('#333333', '2026-02-01T00:00:00.000Z')
    await sync().sync()
    expect(local().typeColors.drop).toBe('#333333')
    useSectionColorStore.setState(colors('#444444', '2026-03-01T00:00:00.000Z'))
    await sync().sync()
    expect(account.settings.typeColors.drop).toBe('#444444')
  })

  it('counts an edit as newer than the copy it changes, even from a device whose clock runs ahead', async () => {
    account.settings = colors('#111111', '2999-01-01T00:00:00.000Z')
    await sync().initializeForUser('u1')
    local().setTypeColor('drop', '#555555')
    expect(Date.parse(local().changedAt!)).toBeGreaterThan(Date.parse('2999-01-01T00:00:00.000Z'))
  })

  it('never writes over an account it could not read', async () => {
    account.error = 'offline'
    local().setTypeColor('drop', '#666666')
    await sync().initializeForUser('u1')
    expect(account.saves).toBe(0)
    expect(sync().error).toBe('offline')
    expect(local().typeColors.drop).toBe('#666666')
  })
})

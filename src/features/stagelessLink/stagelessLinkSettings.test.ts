// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readStagelessLinkIntegrationEnabled, subscribeStagelessLinkIntegration, writeStagelessLinkIntegrationEnabled } from './stagelessLinkSettings'

describe('STAGELESS Link integration gate', () => {
  beforeEach(() => { try { window.localStorage.clear() } catch { /* storage unavailable */ } })
  it('is off by default, persists, and notifies subscribers', () => {
    expect(typeof window.localStorage?.getItem).toBe('function')
    const listener = vi.fn(); const stop = subscribeStagelessLinkIntegration(listener)
    expect(readStagelessLinkIntegrationEnabled()).toBe(false)
    writeStagelessLinkIntegrationEnabled(true)
    expect(readStagelessLinkIntegrationEnabled()).toBe(true); expect(listener).toHaveBeenCalledTimes(1)
    writeStagelessLinkIntegrationEnabled(false)
    expect(readStagelessLinkIntegrationEnabled()).toBe(false); expect(listener).toHaveBeenCalledTimes(2)
    stop(); writeStagelessLinkIntegrationEnabled(true); expect(listener).toHaveBeenCalledTimes(2)
  })
})

import { describe, expect, it } from 'vitest'
import { isTabletUserAgent, resolveMobileApp, shouldUseMobileApp, MOBILE_VIEW_PREFERENCE_KEY, type MobileEnvironment } from './mobileDevice'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const PIXEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'
const phone = (over: Partial<MobileEnvironment> = {}): MobileEnvironment => ({ coarsePointer: true, hoverNone: true, shortSide: 393, screenShortSide: 393, maxTouchPoints: 5, userAgent: IPHONE, ...over })

describe('shouldUseMobileApp', () => {
  it('always routes recognized phones to mobile, even with a desktop-sized viewport or a mouse', () => {
    expect(shouldUseMobileApp(phone())).toBe(true)
    expect(shouldUseMobileApp(phone({ userAgent: PIXEL, shortSide: 412 }))).toBe(true)
    expect(shouldUseMobileApp(phone({ shortSide: 1024, coarsePointer: false, hoverNone: false }))).toBe(true)
  })
  it('keeps iPads, Android tablets and desktops on the full application', () => {
    expect(shouldUseMobileApp(phone({ userAgent: MAC, maxTouchPoints: 5, shortSide: 768, screenShortSide: 768 }))).toBe(false)
    expect(shouldUseMobileApp(phone({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', shortSide: 744, screenShortSide: 744 }))).toBe(false)
    expect(shouldUseMobileApp(phone({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-X710) Chrome/130.0 Safari/537.36', shortSide: 800, screenShortSide: 800 }))).toBe(false)
    expect(shouldUseMobileApp(phone({ coarsePointer: false, hoverNone: false, maxTouchPoints: 0, userAgent: MAC, shortSide: 600, screenShortSide: 1080 }))).toBe(false)
  })
  it('keeps a small Android tablet on the full application', () => {
    const tablet = 'Mozilla/5.0 (Linux; Android 14; Tab A7 Lite) Chrome/130.0 Safari/537.36'
    expect(shouldUseMobileApp(phone({ userAgent: tablet, shortSide: 600, screenShortSide: 600 }))).toBe(false)
  })
  it('recognizes a phone requesting the desktop site by its screen and touch support', () => {
    expect(shouldUseMobileApp(phone({ userAgent: MAC, shortSide: 980, coarsePointer: false, hoverNone: false }))).toBe(true)
    expect(shouldUseMobileApp(phone({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/130.0', shortSide: 980 }))).toBe(true)
  })
  it('uses the viewport fallback only for otherwise unknown touch devices', () => {
    expect(shouldUseMobileApp(phone({ userAgent: 'Unknown', screenShortSide: undefined }))).toBe(true)
    expect(shouldUseMobileApp(phone({ userAgent: 'Unknown', screenShortSide: undefined, shortSide: 1024 }))).toBe(false)
    expect(shouldUseMobileApp(phone({ userAgent: 'Unknown', screenShortSide: undefined, shortSide: 0 }))).toBe(false)
  })
})

describe('resolveMobileApp', () => {
  function fakeWindow(userAgent: string, href: string, stored: string, touch = 5) {
    const data = new Map([[MOBILE_VIEW_PREFERENCE_KEY, stored]])
    const replaced: string[] = []
    const win = {
      navigator: { userAgent, maxTouchPoints: touch },
      screen: { width: touch ? 393 : 1440, height: 852 }, innerWidth: 980, innerHeight: 852,
      matchMedia: () => ({ matches: false }), location: { href },
      localStorage: { removeItem: (key: string) => data.delete(key) },
      history: { state: { preserved: true }, replaceState: (_state: unknown, _title: string, url: string) => replaced.push(url) },
    } as unknown as Window
    return { win, data, replaced }
  }
  it('clears legacy desktop preferences and query overrides without removing other parameters or hashes', () => {
    const { win, data, replaced } = fakeWindow(IPHONE, 'https://app.example.com/?view=desktop&x=1#auth', 'desktop')
    expect(resolveMobileApp(win)).toBe(true)
    expect(data.has(MOBILE_VIEW_PREFERENCE_KEY)).toBe(false)
    expect(replaced).toEqual(['https://app.example.com/?x=1#auth'])
  })
  it('ignores a legacy mobile override on desktop', () => {
    const { win, data } = fakeWindow(MAC, 'https://app.example.com/?view=mobile', 'mobile', 0)
    expect(resolveMobileApp(win)).toBe(false)
    expect(data.has(MOBILE_VIEW_PREFERENCE_KEY)).toBe(false)
  })
  it('still routes correctly when storage is blocked', () => {
    const { win } = fakeWindow(IPHONE, 'https://app.example.com/', 'desktop')
    Object.defineProperty(win, 'localStorage', { get: () => { throw new Error('blocked') } })
    expect(resolveMobileApp(win)).toBe(true)
  })
  it('recognizes tablets', () => {
    expect(isTabletUserAgent(IPHONE, 5)).toBe(false)
    expect(isTabletUserAgent(PIXEL, 5)).toBe(false)
    expect(isTabletUserAgent(MAC, 5)).toBe(true)
    expect(isTabletUserAgent(MAC, 0)).toBe(false)
  })
})

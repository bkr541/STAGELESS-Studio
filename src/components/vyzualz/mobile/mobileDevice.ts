/** Phones always use the dedicated mobile shell. Desktop's explicit preview frame is handled by App.tsx. */
export const MOBILE_MAX_SHORT_SIDE_PX = 820
/** Android counts 600 CSS px and wider as a tablet, so a screen must be narrower than this to be treated as a phone by size alone. */
const TABLET_SCREEN_MIN_SHORT_SIDE_PX = 600
export const MOBILE_VIEW_PREFERENCE_KEY = 'drmvyz.mobile.viewPreference.v1'
export const MOBILE_VIEW_PARAM = 'view'

export interface MobileEnvironment {
  coarsePointer: boolean
  hoverNone: boolean
  shortSide: number
  /** Physical screen in CSS pixels, not the potentially desktop-sized layout viewport. */
  screenShortSide?: number
  maxTouchPoints: number
  userAgent: string
}

export function isTabletUserAgent(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPad/i.test(userAgent)) return true
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return true
  return /Android/i.test(userAgent) && !/Mobile/i.test(userAgent)
}

export function shouldUseMobileApp(environment: MobileEnvironment): boolean {
  const { userAgent, maxTouchPoints, screenShortSide, shortSide, coarsePointer, hoverNone } = environment
  if (/iPad/i.test(userAgent)) return false
  // A phone UA is stronger than viewport/pointer heuristics (desktop-site mode, external mouse, rotation).
  if (/iPhone|iPod/i.test(userAgent) || /Android.*Mobile/i.test(userAgent)) return true
  // Request Desktop Site can hide the phone UA and enlarge the viewport. A genuinely phone-sized touch screen still wins.
  if (maxTouchPoints > 0 && screenShortSide && screenShortSide < TABLET_SCREEN_MIN_SHORT_SIDE_PX) return true
  if (isTabletUserAgent(userAgent, maxTouchPoints)) return false
  return coarsePointer && hoverNone && maxTouchPoints > 0 && shortSide > 0 && shortSide <= MOBILE_MAX_SHORT_SIDE_PX
}

export function readMobileEnvironment(win: Window = window): MobileEnvironment {
  const match = (query: string) => { try { return win.matchMedia?.(query).matches === true } catch { return false } }
  return {
    coarsePointer: match('(pointer: coarse)'),
    hoverNone: match('(hover: none)'),
    shortSide: Math.min(win.innerWidth || 0, win.innerHeight || 0),
    screenShortSide: Math.min(win.screen?.width || 0, win.screen?.height || 0),
    maxTouchPoints: win.navigator?.maxTouchPoints ?? 0,
    userAgent: win.navigator?.userAgent ?? '',
  }
}

export function resolveMobileApp(win: Window = window): boolean {
  // Migrate existing installations, including users stranded in the desktop shell.
  // Neither storage failures nor old bookmarked view parameters can override device detection.
  try { win.localStorage.removeItem(MOBILE_VIEW_PREFERENCE_KEY) } catch { /* Storage can be blocked. */ }
  try {
    const url = new URL(win.location.href)
    if (url.searchParams.has(MOBILE_VIEW_PARAM)) {
      url.searchParams.delete(MOBILE_VIEW_PARAM)
      win.history.replaceState(win.history.state, '', url.toString())
    }
  } catch { /* URL cleanup is best effort; routing never consults this parameter. */ }
  return shouldUseMobileApp(readMobileEnvironment(win))
}

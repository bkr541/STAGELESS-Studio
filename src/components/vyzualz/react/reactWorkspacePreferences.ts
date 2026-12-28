import { useEffect, useState } from 'react'
import type { ReactLeftTab, ReactLowerSurface } from './reactWorkspaceComposition'

export interface ReactWorkspacePreferences {
  leftCollapsed: boolean
  rightCollapsed: boolean
  leftTab: ReactLeftTab
}

const STORAGE_KEY = 'drmvyz:react:workspace-preferences:v1'
const DEFAULTS: ReactWorkspacePreferences = {
  leftCollapsed: false,
  rightCollapsed: false,
  leftTab: 'workspace',
}

export function readReactWorkspacePreferences(): ReactWorkspacePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<ReactWorkspacePreferences>
    return {
      leftCollapsed: typeof parsed.leftCollapsed === 'boolean' ? parsed.leftCollapsed : DEFAULTS.leftCollapsed,
      rightCollapsed: typeof parsed.rightCollapsed === 'boolean' ? parsed.rightCollapsed : DEFAULTS.rightCollapsed,
      leftTab: parsed.leftTab === 'media' || parsed.leftTab === 'layers'
        ? parsed.leftTab
        : 'workspace',
    }
  } catch {
    return { ...DEFAULTS }
  }
}

export function writeReactWorkspacePreferences(preferences: ReactWorkspacePreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch (error) {
    console.warn('[ReactView] Workspace preferences could not be saved', error)
  }
}

export function useReactWorkspacePreferences() {
  const initial = readReactWorkspacePreferences()
  const [leftCollapsed, setLeftCollapsed] = useState(initial.leftCollapsed)
  const [rightCollapsed, setRightCollapsed] = useState(initial.rightCollapsed)
  // Not saved: STAGELESS always launches on the Track Map.
  const [lowerSurface, setLowerSurface] = useState<ReactLowerSurface>('trackMap')
  const [leftTab, setLeftTab] = useState<ReactLeftTab>(initial.leftTab)

  useEffect(() => {
    writeReactWorkspacePreferences({
      leftCollapsed,
      rightCollapsed,
      leftTab,
    })
  }, [leftCollapsed, leftTab, rightCollapsed])

  return {
    leftCollapsed,
    setLeftCollapsed,
    rightCollapsed,
    setRightCollapsed,
    lowerSurface,
    setLowerSurface,
    leftTab,
    setLeftTab,
  }
}

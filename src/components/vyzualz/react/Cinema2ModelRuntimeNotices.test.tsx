// @vitest-environment jsdom
;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationPageProvider, useNotificationStore } from '../../../stores/notificationStore'
import { WithNotificationDrawer, drawerText } from '../../../test/WithNotificationDrawer'
import { Cinema2ModelRuntimeNotices } from './Cinema2ModelRuntimeNotices'
import type { Cinema2Runtime } from '../cinema2/runtime/Cinema2Runtime'

let host: HTMLDivElement, root: ReturnType<typeof createRoot>
const warning = { code: 'CINEMA2_USER_MODEL_SLICES_OPEN', message: 'Only closed contours receive cut-face caps.' }
// The card says it in plain words and keeps the recorded message under Show Details.
const shown = 'Parts of this model are not closed, so some cut faces are left open. No action is needed.'
beforeEach(() => { vi.useFakeTimers(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })
const fake = (diagnostics = [warning]) => {
  const modules = [{ diagnostics }, { diagnostics }]
  return { modules, runtime: { getModuleRuntimeSnapshot: () => ({ modules }) } as unknown as Cinema2Runtime }
}

describe('Cinema 2.0 model notification placement', () => {
  it('registers one warning while the drawer is closed and renders no inline card', async () => {
    const { runtime } = fake()
    await act(async () => root.render(<NotificationPageProvider value="react"><Cinema2ModelRuntimeNotices runtime={runtime} /></NotificationPageProvider>))
    expect(host.textContent).toBe(''); expect(useNotificationStore.getState().pages.react).toHaveLength(1)
    expect(useNotificationStore.getState().pages.react[0].tone).toBe('warning')
    await act(async () => root.render(<WithNotificationDrawer><Cinema2ModelRuntimeNotices runtime={runtime} /></WithNotificationDrawer>))
    expect(host.textContent).toBe(''); expect(drawerText().split(shown)).toHaveLength(2)
  })
  it('removes resolved warnings, updates changed diagnostics, and clears them when the runtime retires', async () => {
    const { runtime, modules } = fake()
    const render = async (value: Cinema2Runtime | null) => act(async () => root.render(<WithNotificationDrawer><Cinema2ModelRuntimeNotices runtime={value} /></WithNotificationDrawer>))
    await render(runtime); expect(drawerText()).toContain(shown)
    modules.forEach(module => { module.diagnostics = [] })
    await act(async () => vi.advanceTimersByTime(500)); expect(drawerText()).not.toContain(shown)
    modules[0].diagnostics = [{ code: 'CINEMA2_USER_MODEL_MISSING', message: 'This model has been deleted or is unavailable.' }]
    await act(async () => vi.advanceTimersByTime(500)); expect(drawerText()).toContain('This model has been deleted or is unavailable.')
    expect(drawerText()).toContain('The model could not be shown in this scene')
    await render(null); expect(useNotificationStore.getState().pages.react).toHaveLength(0)
  })
  it('reports every distinct model warning without admitting transient loading or unrelated diagnostics', async () => {
    const { runtime, modules } = fake()
    modules[0].diagnostics.push({ code: 'CINEMA2_USER_MODEL_VOXEL_SHELL', message: 'Using the actual surface shell.' }, { code: 'CINEMA2_USER_MODEL_LOADING', message: 'Loading…' }, { code: 'OTHER_WARNING', message: 'Unrelated.' })
    await act(async () => root.render(<WithNotificationDrawer><Cinema2ModelRuntimeNotices runtime={runtime} /></WithNotificationDrawer>))
    expect(useNotificationStore.getState().pages.react).toHaveLength(2)
    expect(drawerText()).toContain(shown); expect(drawerText()).toContain('This model has gaps in its surface')
    expect(drawerText()).not.toContain('Loading…'); expect(drawerText()).not.toContain('Unrelated.')
  })
  it('shows each failing model name in the detailed notice instead of merging identical failure reasons', async () => {
    const { runtime, modules } = fake()
    modules[0].diagnostics = [{ code: 'CINEMA2_USER_MODEL_MISSING', message: 'Model “Stage Logo” (v1): The selected model or pinned version is unavailable or deleted.' }]
    modules[1].diagnostics = [{ code: 'CINEMA2_USER_MODEL_MISSING', message: 'Model “Robot” (v2): The selected model or pinned version is unavailable or deleted.' }]
    await act(async () => root.render(<WithNotificationDrawer><Cinema2ModelRuntimeNotices runtime={runtime} /></WithNotificationDrawer>))
    expect(useNotificationStore.getState().pages.react).toHaveLength(2)
    expect(drawerText()).toContain('“Stage Logo” (v1) could not be shown in this scene')
    expect(drawerText()).toContain('“Robot” (v2) could not be shown in this scene')
  })
})

it('names the affected model for preparation warnings and keeps models with identical warnings separate', async () => {
  const modules = [
    { moduleId: 'hero', diagnostics: [warning], inspection: { userModel: { binding: 'model-1:1', modelName: 'Stage Logo' } } },
    { moduleId: 'backdrop', diagnostics: [warning], inspection: { userModel: { binding: 'model-2:4' } } },
  ]
  const runtime = { getModuleRuntimeSnapshot: () => ({ modules }) } as unknown as Cinema2Runtime
  await act(async () => root.render(<WithNotificationDrawer><Cinema2ModelRuntimeNotices runtime={runtime} /></WithNotificationDrawer>))
  expect(useNotificationStore.getState().pages.react).toHaveLength(2)
  expect(drawerText()).toContain(`Model “Stage Logo”: ${shown}`)
  expect(drawerText()).toContain(`Model model-2:4: ${shown}`)
})

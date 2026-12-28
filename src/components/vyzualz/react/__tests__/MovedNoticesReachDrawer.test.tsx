// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { drawerText, WithNotificationDrawer } from '../../../../test/WithNotificationDrawer'
import { handleReactPersistenceStatus, useReactPersistenceStatusStore } from '../../../../stores/reactPersistenceStatusStore'
import { useReactStore } from '../../../../stores/reactStore'
import { ReactPersistenceStatus } from '../ReactPersistenceStatus'
import { RecordingPanel } from '../../recording/RecordingPanel'

vi.mock('../useFontPreviewPreload', () => ({ useFontPreviewPreload: () => ({}) }))

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  useReactPersistenceStatusStore.getState().reset()
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  useReactPersistenceStatusStore.getState().reset()
})

const show = (node: React.ReactNode) => act(async () => { root.render(<WithNotificationDrawer>{node}</WithNotificationDrawer>) })

describe('save failure', () => {
  it('is listed in the Notifications drawer with the reason and a working retry', async () => {
    const retry = vi.fn().mockResolvedValue(true)
    await show(<ReactPersistenceStatus />)
    act(() => handleReactPersistenceStatus({ phase: 'error', storageName: 'react', error: 'IndexedDB unavailable', retry }))
    expect(drawerText()).toContain('Your React view changes were not saved')
    expect(drawerText()).toContain('Send support the text under Show Details.')

    const button = [...document.body.querySelectorAll<HTMLButtonElement>('.vz-notifications-drawer button')].find(b => /Retry save/.test(b.textContent ?? ''))!
    await act(async () => { button.click(); await Promise.resolve() })
    expect(retry).toHaveBeenCalledTimes(1)
  })
})

describe('recording notices', () => {
  const panel = (props: { recorderError: string | null; recorderState?: 'idle' | 'recording'; liveFps?: number }) => (
    <RecordingPanel
      canvas={document.createElement('canvas')}
      recorderState={props.recorderState ?? 'idle'}
      recordingMode={props.recorderState === 'recording' ? 'video-audio' : null}
      recordingTime={5}
      recorderError={props.recorderError}
      fps={60}
      liveFps={props.liveFps ?? 60}
      onFpsChange={() => undefined}
      onStartRecording={() => undefined}
      onStopRecording={() => undefined}
      hasActiveProgramAudio
      onExportPng={() => undefined}
    />
  )

  it('lists a recording error and the FPS warning in the drawer instead of inside the panel', async () => {
    await show(panel({ recorderError: 'Failed to start recording: encoder busy', recorderState: 'recording', liveFps: 20 }))
    expect(drawerText()).toContain('Recording did not start')
    expect(drawerText()).toContain('choose another video format.')
    expect(drawerText()).toContain('Your recording may be choppy')
    expect(container.textContent).not.toContain('encoder busy')
  })

  it('lists nothing while recording is healthy', async () => {
    await show(panel({ recorderError: null, recorderState: 'recording', liveFps: 60 }))
    expect(drawerText()).not.toContain('Recording did not start')
    expect(drawerText()).not.toContain('Your recording may be choppy')
  })
})

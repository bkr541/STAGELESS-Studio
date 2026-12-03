// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ModelPrepareGroup } from './ModelPrepareGroup'
import { cinema2LiveModelPreparation } from '../cinema2/model/Cinema2LiveModelPreparation'
import { serializeUserModelBinding } from '../cinema2/model/Cinema2ModelBinding'
import { MODEL_ID, USER_A } from '../../../features/models/__tests__/modelAssetFixtures'

;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true
const binding = { kind: 'user-model' as const, modelAssetId: MODEL_ID, version: 3 }
const key = serializeUserModelBinding(binding)
let container: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  container = document.createElement('div'); document.body.append(container)
  root = createRoot(container)
  cinema2LiveModelPreparation.store.setState({ userId: USER_A, models: {}, preferenceError: null })
})
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks() })
const render = (version = 3) => act(async () => {
  root.render(<ModelPrepareGroup assetId={version ? MODEL_ID : null} ownerId={USER_A} version={version} available={!!version} />)
})
const liveButton = () => container.querySelector<HTMLButtonElement>('[aria-label="Prepare for Live Use"]')!

describe('model Prepare group', () => {
  it('shows one Live Use action and two disabled placeholders, and targets the saved version', async () => {
    const enable = vi.spyOn(cinema2LiveModelPreparation, 'enable').mockImplementation(() => {})
    await render()
    expect(container.querySelector('.drc-header')?.textContent).toBe('Prepare')
    const buttons = container.querySelectorAll<HTMLButtonElement>('.mm-model-prepare-actions button')
    expect(buttons).toHaveLength(3)
    expect(buttons[0].textContent).toBe('Live Use')
    expect(buttons[1].disabled).toBe(true); expect(buttons[2].disabled).toBe(true)
    await act(async () => liveButton().click())
    expect(enable).toHaveBeenCalledWith(binding)
    await render(0)
    expect(liveButton().disabled).toBe(true)
    expect(container.textContent).toContain('Save a model version')
  })

  it('reports preparation and memory, retries failures, and switches Live Use off', async () => {
    const disable = vi.spyOn(cinema2LiveModelPreparation, 'disable').mockImplementation(() => {})
    const retry = vi.spyOn(cinema2LiveModelPreparation, 'retry').mockImplementation(() => {})
    await render()
    await act(async () => cinema2LiveModelPreparation.store.setState({ models: { [key]: { status: 'ready', memoryBytes: 1048576, message: null } } }))
    expect(liveButton().getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Ready · Version 3 · 1.0 MiB')
    expect(container.textContent).toContain('1.0 MiB / 256.0 MiB')
    await act(async () => liveButton().click())
    expect(disable).toHaveBeenCalledWith(binding)
    await act(async () => cinema2LiveModelPreparation.store.setState({ models: { [key]: { status: 'error', memoryBytes: 0, message: 'Model unavailable.' } } }))
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Failed')
    await act(async () => container.querySelector<HTMLButtonElement>('[aria-label="Retry preparation"]')!.click())
    expect(retry).toHaveBeenCalledWith(binding)
  })
})

// @vitest-environment jsdom
;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  updateUser: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('../../lib/supabase', () => ({ supabaseConfigured: true, supabase: { auth } }))

import { AccountDataLoadFailedScreen, ResetPasswordCompletionScreen } from './AuthPage'

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.clearAllMocks() })

async function typePasswords(value: string) {
  for (const input of host.querySelectorAll<HTMLInputElement>('input')) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
}
const button = (text: string) => [...host.querySelectorAll('button')].find(element => element.textContent === text)!

describe('Set New Password (audit AUTH-01)', () => {
  it('finishes the recovery only after the new password is saved', async () => {
    const onPasswordSaved = vi.fn()
    auth.updateUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'Password is too weak' } })
    await act(async () => root.render(<ResetPasswordCompletionScreen onPasswordSaved={onPasswordSaved} />))
    await typePasswords('correct horse battery')
    await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(onPasswordSaved).not.toHaveBeenCalled()
    expect(host.textContent).toContain('Password is too weak')

    auth.updateUser.mockResolvedValueOnce({ data: { user: { id: 'user-a' } }, error: null })
    await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    expect(auth.updateUser).toHaveBeenLastCalledWith({ password: 'correct horse battery' })
    expect(onPasswordSaved).toHaveBeenCalledWith('user-a')
  })

  it('can be left by signing out, removing the session from this computer even when the server cannot be reached', async () => {
    auth.signOut.mockResolvedValueOnce({ error: { message: 'Failed to fetch' } }).mockResolvedValueOnce({ error: null })
    await act(async () => root.render(<ResetPasswordCompletionScreen onPasswordSaved={vi.fn()} />))
    await act(async () => button('Cancel and sign out').click())
    expect(auth.signOut).toHaveBeenNthCalledWith(1)
    expect(auth.signOut).toHaveBeenNthCalledWith(2, { scope: 'local' })
  })
})

describe('Saved work not loaded (audit PRIV-04)', () => {
  it('offers Try Again and Sign out', async () => {
    const onRetry = vi.fn(async () => {}), onSignOut = vi.fn(async () => {})
    await act(async () => root.render(<AccountDataLoadFailedScreen onRetry={onRetry} onSignOut={onSignOut} />))
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Nothing has been changed or overwritten')
    await act(async () => button('Try Again').click())
    expect(onRetry).toHaveBeenCalledOnce()
    await act(async () => button('Sign out').click())
    expect(onSignOut).toHaveBeenCalledOnce()
  })
})

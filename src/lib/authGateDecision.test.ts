// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { decideAuthEvent, decideStartupSession } from './authGateDecision'
import { clearPasswordRecoveryPending, isPasswordRecoveryPending } from './passwordRecoveryState'

beforeEach(() => { localStorage.clear(); clearPasswordRecoveryPending() })

describe('password recovery holds until the new password is saved (audit AUTH-01)', () => {
  it('keeps Set New Password through every later event for that account, including returning to the window and a refresh', () => {
    expect(decideAuthEvent('PASSWORD_RECOVERY', 'user-a')).toEqual({ kind: 'password-recovery' })
    for (const event of ['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED', 'INITIAL_SESSION']) {
      expect(decideAuthEvent(event, 'user-a'), event).toEqual({ kind: 'password-recovery' })
    }
  })

  it('returns to Set New Password after a reload or restart, online or offline', () => {
    decideAuthEvent('PASSWORD_RECOVERY', 'user-a')
    expect(decideStartupSession('user-a')).toEqual({ kind: 'password-recovery' })
  })

  it('ends with signing out, after which the account signs in normally', () => {
    decideAuthEvent('PASSWORD_RECOVERY', 'user-a')
    expect(decideAuthEvent('SIGNED_OUT', null)).toEqual({ kind: 'deactivate' })
    expect(isPasswordRecoveryPending('user-a')).toBe(false)
    expect(decideAuthEvent('SIGNED_IN', 'user-a')).toEqual({ kind: 'activate', userId: 'user-a', confirmed: true })
  })

  it('ends once the password is saved (the screen clears it), after which events open the studio', () => {
    decideAuthEvent('PASSWORD_RECOVERY', 'user-a')
    clearPasswordRecoveryPending()
    expect(decideAuthEvent('USER_UPDATED', 'user-a')).toEqual({ kind: 'activate', userId: 'user-a', confirmed: true })
  })

  it('does not hold a different account that signs in on the same computer', () => {
    decideAuthEvent('PASSWORD_RECOVERY', 'user-a')
    expect(decideAuthEvent('SIGNED_IN', 'user-b')).toEqual({ kind: 'activate', userId: 'user-b', confirmed: true })
  })

  it('treats only server-issued events as a confirmed sign-in', () => {
    expect(decideAuthEvent('INITIAL_SESSION', 'user-a')).toEqual({ kind: 'activate', userId: 'user-a', confirmed: false })
    expect(decideAuthEvent('TOKEN_REFRESHED', 'user-a')).toEqual({ kind: 'activate', userId: 'user-a', confirmed: true })
    expect(decideStartupSession(null)).toBeNull()
    // getSession() can return the cached session without contacting the server, so a startup session is not a confirmation.
    expect(decideStartupSession('user-a')).toEqual({ kind: 'activate', userId: 'user-a', confirmed: false })
  })

  it('leaves a startup without a session to the startup check, since a refresh with no network reports the same', () => {
    expect(decideAuthEvent('INITIAL_SESSION', null)).toEqual({ kind: 'ignore' })
    expect(decideAuthEvent('SIGNED_OUT', null)).toEqual({ kind: 'deactivate' })
  })
})

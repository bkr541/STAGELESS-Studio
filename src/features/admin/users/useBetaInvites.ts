import { useCallback, useEffect, useState } from 'react'
import { addBetaInvite, loadBetaInvites, removeBetaInvite, type BetaInvite } from './betaInvitesApi'

export interface BetaInvites {
  invites: readonly BetaInvite[]
  status: 'loading' | 'ready' | 'error'
  busy: boolean
  /** Why the last load, invite or withdrawal failed, naming the email. */
  message: string | null
  load: () => void
  /** Both answer whether it was saved. */
  add: (email: string, note: string) => Promise<boolean>
  remove: (email: string) => Promise<boolean>
}

/** The private beta's invite list. Withdrawing an invite does not remove an account that already exists. */
export function useBetaInvites(): BetaInvites {
  const [invites, setInvites] = useState<readonly BetaInvite[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const load = useCallback(() => {
    setStatus('loading'); setMessage(null)
    loadBetaInvites().then(rows => { setInvites(rows); setStatus('ready') }).catch((error: Error) => { setMessage(error.message); setStatus('error') })
  }, [])
  useEffect(load, [load])

  const run = async (work: () => Promise<void>, failed: string) => {
    setBusy(true); setMessage(null)
    try { await work(); return true } catch (error) {
      setMessage(`${failed}${error instanceof Error ? ` ${error.message}` : ''}`)
      return false
    } finally { setBusy(false) }
  }
  const add = (email: string, note: string) => run(async () => {
    const created = await addBetaInvite(email, note)
    setInvites(current => [created, ...current])
  }, `The invite for ${email.trim()} was not saved.`)
  const remove = (email: string) => run(async () => {
    await removeBetaInvite(email)
    setInvites(current => current.filter(invite => invite.email !== email))
  }, `The invite for ${email} was not withdrawn.`)

  return { invites, status, busy, message, load, add, remove }
}

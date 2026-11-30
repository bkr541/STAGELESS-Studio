import { useCallback, useEffect, useMemo, useState } from 'react'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { DatePicker } from '../../../components/shared/DatePicker'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { NoticeCard } from '../../../components/vyzualz/react/controls/NoticeCard'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { Collapsible, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { formatDate, formatDateTime } from '../formatting'
import { deleteAdminUser, loadAdminUsers } from './usersApi'
import { BetaInvitesPanel } from './BetaInvitesPanel'
import { filterUsers, sortUsers, userLabel, type AdminUser, type SortDirection, type UserSortKey } from './userDirectory'

const NOOP = () => undefined
const COLUMNS: readonly { key: UserSortKey; label: string }[] = [
  { key: 'name', label: 'User' }, { key: 'artist', label: 'Artist / DJ' }, { key: 'email', label: 'Email' },
  { key: 'created', label: 'Registered' }, { key: 'lastSignIn', label: 'Last sign-in' }, { key: 'updated', label: 'Updated' },
]

function Avatar({ user, size = 28 }: { user: AdminUser; size?: number }) {
  const initials = userLabel(user).slice(0, 2).toUpperCase()
  return (
    <span className="vz-header-avatar adm-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {user.avatar_url ? <img src={user.avatar_url} alt="" className="vz-header-avatar-img" /> : <span className="vz-header-avatar-initials">{initials}</span>}
    </span>
  )
}

/** Permanent deletion: the admin types the user's email to confirm; the invite is kept unless revoked, so the email can sign up again. */
function DeleteUserDialog({ user, onCancel, onDeleted }: { user: AdminUser; onCancel: () => void; onDeleted: (message: string) => void }) {
  const [typed, setTyped] = useState('')
  const [revokeInvite, setRevokeInvite] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const email = (user.email ?? '').trim().toLowerCase()
  const matches = email.length > 0 && typed.trim().toLowerCase() === email
  const confirm = async () => {
    setBusy(true); setError(null)
    try {
      const result = await deleteAdminUser(user.id, typed, revokeInvite)
      onDeleted(`${userLabel(user)} was deleted with ${result.storageObjects} stored file${result.storageObjects === 1 ? '' : 's'}.${result.inviteRevoked ? ' Their beta invite was revoked.' : email ? ' Their beta invite was kept, so the email can sign up again.' : ''}`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); setBusy(false) }
  }
  return (
    <ConfirmDialog
      title="Delete User"
      danger
      message={<>Permanently delete <strong>{userLabel(user)}</strong> ({user.email ?? 'no email'}) with their profile, media, audio, presets, shows, settings and every stored file. This cannot be undone.</>}
      notice={error ?? undefined}
      noticeTone="error"
      noticeTitle={error ? 'Deletion failed' : undefined}
      confirmLabel="Delete User"
      busyLabel="Deleting…"
      busy={busy}
      confirmDisabled={!matches}
      onCancel={onCancel}
      onConfirm={() => { void confirm() }}
    >
      <TextInputRow label="Type the user's email to confirm" value={typed} onChange={setTyped} maxLength={320} placeholder={user.email ?? ''} />
      <ToggleRow label="Revoke Beta Invite" value={revokeInvite} onChange={setRevokeInvite} description="On: this email can no longer sign up (terms of service, failed payment). Off: the email can be invited-in again right away (testing, deletion request)." />
    </ConfirmDialog>
  )
}

function UserDetail({ user, onDelete }: { user: AdminUser; onDelete: () => void }) {
  return (
    <div className="rv-workspace-panel" aria-label={`${userLabel(user)} profile`}>
      <div className="rv-workspace-panel-body">
        <div className="rv-inspector rv-inspector-scroll">
          <div className="adm-detail-identity"><Avatar user={user} size={64} /><strong>{userLabel(user)}</strong></div>
          <div className="rv-ctrl-group">
            <Collapsible label="Profile">
              <TextInputRow label="User ID" value={user.id} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Email" value={user.email ?? '—'} onChange={NOOP} readOnly maxLength={320} />
              <TextInputRow label="Display Name" value={user.display_name ?? '—'} onChange={NOOP} readOnly maxLength={200} />
              <TextInputRow label="Artist / DJ Name" value={user.artist_name ?? '—'} onChange={NOOP} readOnly maxLength={200} />
              <TextInputRow label="Profile Picture" value={user.avatar_url ?? '—'} onChange={NOOP} readOnly maxLength={1000} />
            </Collapsible>
            <Collapsible label="Account">
              <TextInputRow label="Account Created" value={formatDateTime(user.created_at)} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Last Updated" value={formatDateTime(user.updated_at)} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Last Sign-In" value={user.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : 'Never signed in'} onChange={NOOP} readOnly maxLength={64} />
            </Collapsible>
            <Collapsible label="Danger Zone">
              <span className="rv-ctrl-description">Permanently deletes this user and everything they own, including stored files.</span>
              <IconChipButton onClick={onDelete}>Delete User…</IconChipButton>
            </Collapsible>
          </div>
        </div>
      </div>
    </div>
  )
}

/** User directory: browse users and permanently delete one (with typed-email confirmation). No editing or suspending. */
export function UsersTab() {
  const [users, setUsers] = useState<readonly AdminUser[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sortKey, setSortKey] = useState<UserSortKey>('created')
  const [direction, setDirection] = useState<SortDirection>('desc')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showInvites, setShowInvites] = useState(false)
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null)

  const load = useCallback(() => {
    setStatus('loading'); setError(null)
    loadAdminUsers().then(rows => { setUsers(rows); setStatus('ready') }).catch((reason: Error) => { setError(reason.message); setStatus('error') })
  }, [])
  useEffect(load, [load])

  const visible = useMemo(() => sortUsers(filterUsers(users, { query, registeredFrom: from, registeredTo: to }), sortKey, direction), [users, query, from, to, sortKey, direction])
  const selected = users.find(user => user.id === selectedId) ?? null
  const sortBy = (key: UserSortKey) => {
    if (key === sortKey) setDirection(current => (current === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setDirection(key === 'created' || key === 'lastSignIn' || key === 'updated' ? 'desc' : 'asc') }
  }

  return (
    <div className="adm-split">
      <section className="adm-main" aria-label="Registered users">
        <div className="adm-toolbar">
          <LibrarySearchRow value={query} onChange={setQuery} placeholder="Search name or email" label="Search users" clearable className="adm-search" />
          <div className="adm-date"><span id="adm-registered-from-label">Registered from</span><DatePicker value={from} max={to || undefined} onChange={setFrom} ariaLabelledBy="adm-registered-from-label" placeholder="Any date" size="dense" className="adm-date-picker" /></div>
          <div className="adm-date"><span id="adm-registered-to-label">to</span><DatePicker value={to} min={from || undefined} onChange={setTo} ariaLabelledBy="adm-registered-to-label" placeholder="Any date" size="dense" menuAlign="end" className="adm-date-picker" /></div>
          <span className="adm-count" role="status" aria-live="polite">
            <strong>{users.length.toLocaleString()}</strong> registered{visible.length !== users.length ? ` · ${visible.length.toLocaleString()} shown` : ''}
          </span>
          <IconChipButton tone={showInvites ? 'primary' : 'default'} aria-pressed={showInvites} onClick={() => setShowInvites(value => !value)}>Beta Invites</IconChipButton>
        </div>
        {status === 'error' && <NoticeCard tone="warning" title="Users could not be loaded" role="alert">{error} <IconChipButton onClick={load}>Try again</IconChipButton></NoticeCard>}
        {status === 'loading' && <p className="adm-empty" role="status">Loading users…</p>}
        {status === 'ready' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  {COLUMNS.map(column => (
                    <th key={column.key} scope="col" aria-sort={sortKey === column.key ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" className="adm-sort" onClick={() => sortBy(column.key)}>
                        {column.label}<span aria-hidden="true">{sortKey === column.key ? (direction === 'asc' ? ' ▲' : ' ▼') : ''}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map(user => (
                  <tr key={user.id} className={user.id === selectedId ? 'is-selected' : undefined} onClick={() => { setSelectedId(user.id); setShowInvites(false) }}>
                    <td>
                      <button type="button" className="adm-row-button" aria-pressed={user.id === selectedId} onClick={event => { event.stopPropagation(); setSelectedId(user.id); setShowInvites(false) }}>
                        <Avatar user={user} /><span>{userLabel(user)}</span>
                      </button>
                    </td>
                    <td>{user.artist_name ?? '—'}</td>
                    <td className="adm-ellipsis" title={user.email ?? undefined}>{user.email ?? '—'}</td>
                    <td>{formatDate(user.created_at)}</td>
                    <td>{user.last_sign_in_at ? formatDate(user.last_sign_in_at) : '—'}</td>
                    <td>{formatDate(user.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && <p className="adm-empty">{users.length === 0 ? 'No users yet.' : 'No users match.'}</p>}
          </div>
        )}
      </section>
      <aside className="adm-detail" aria-label={showInvites ? 'Beta invites' : 'User profile'}>
        {deletedMessage && <NoticeCard tone="success" title="User deleted" role="status" onDismiss={() => setDeletedMessage(null)}>{deletedMessage}</NoticeCard>}
        {showInvites ? <BetaInvitesPanel /> : selected ? <UserDetail user={selected} onDelete={() => setDeleting(selected)} /> : <p className="adm-empty">Select a user to see their profile.</p>}
        {deleting && <DeleteUserDialog user={deleting} onCancel={() => setDeleting(null)} onDeleted={message => { setDeleting(null); setSelectedId(null); setDeletedMessage(message); void load() }} />}
      </aside>
    </div>
  )
}

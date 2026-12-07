import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { DatePicker } from '../../../components/shared/DatePicker'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { NoticeCard } from '../../../components/vyzualz/react/controls/NoticeCard'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import { Collapsible, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import { AdminDrawer, AdminPage, AdminPrimaryAction, DrawerActions, FiltersButton, RowOpenButton, SortControl } from '../AdminPage'
import { formatDate, formatDateTime } from '../formatting'
import { deleteAdminUser, loadAdminUsers } from './usersApi'
import { isValidInviteEmail, normalizeInviteEmail, type BetaInvite } from './betaInvitesApi'
import { useBetaInvites, type BetaInvites } from './useBetaInvites'
import { filterUsers, sortUsers, userLabel, type AdminUser, type SortDirection, type UserSortKey } from './userDirectory'

const NOOP = () => undefined
type AccountView = 'all' | 'registered' | 'invited'
type DrawerTab = 'overview' | 'activity' | 'access'
type OpenDrawer = { kind: 'user'; id: string } | { kind: 'invite'; email: string } | { kind: 'new-invite' } | null
/** One row of the directory: a registered user, or an email that is invited and has no account. */
type Account = AdminUser & { invite?: BetaInvite }

const COLUMNS: readonly { key: UserSortKey; label: string }[] = [
  { key: 'name', label: 'User' }, { key: 'email', label: 'Email' }, { key: 'created', label: 'Registered' }, { key: 'lastSignIn', label: 'Last sign-in' },
]
const SORTS: { value: UserSortKey; label: string }[] = [
  { value: 'created', label: 'Sort: Registered' }, { value: 'name', label: 'Sort: Name' }, { value: 'artist', label: 'Sort: Artist / DJ' }, { value: 'email', label: 'Sort: Email' },
  { value: 'lastSignIn', label: 'Sort: Last sign-in' }, { value: 'updated', label: 'Sort: Updated' },
]
const NEWEST_FIRST: readonly UserSortKey[] = ['created', 'lastSignIn', 'updated']

const invitedAccount = (invite: BetaInvite): Account => ({ id: `invite:${invite.email}`, email: invite.email, display_name: null, artist_name: null, avatar_url: null, created_at: invite.created_at, updated_at: null, last_sign_in_at: null, invite })

function Avatar({ user, size = 32 }: { user: AdminUser; size?: number }) {
  const words = userLabel(user).split(/\s+/).filter(Boolean)
  const initials = (words.length > 1 ? `${words[0]![0]}${words[words.length - 1]![0]}` : userLabel(user).slice(0, 2)).toUpperCase()
  return (
    <span className="vz-header-avatar adm-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {user.avatar_url ? <img src={user.avatar_url} alt="" className="vz-header-avatar-img" /> : <span className="vz-header-avatar-initials">{initials}</span>}
    </span>
  )
}

function AccountStatus({ invited }: { invited: boolean }) {
  return <span className="adm-status" data-status={invited ? 'draft' : 'published'}>{invited ? 'Invited' : 'Active'}</span>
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
      message={<>Permanently delete <strong>{userLabel(user)}</strong> ({user.email ?? 'no email'}) with their profile, media, audio, scenes, shows, settings and every stored file. This cannot be undone.</>}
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

const inviteState = (invite: BetaInvite) => (invite.accepted_at ? `Joined ${formatDate(invite.accepted_at)}` : `Invited ${formatDate(invite.created_at)}`)

function InviteFailure({ invites }: { invites: BetaInvites }) {
  if (!invites.message) return null
  return <NoticeCard tone="warning" title={invites.status === 'error' ? 'Invites could not be loaded' : 'Not saved'} role="alert">{invites.message} {invites.status === 'error' && <IconChipButton onClick={invites.load}>Try again</IconChipButton>}</NoticeCard>
}

function UserDrawer({ user, invite, invites, onClose, onDelete }: { user: AdminUser; invite: BetaInvite | null; invites: BetaInvites; onClose: () => void; onDelete: () => void }) {
  const [tab, setTab] = useState<DrawerTab>('overview')
  return (
    <AdminDrawer label={`${userLabel(user)} profile`} eyebrow="User Accounts" title={userLabel(user)} onClose={onClose} footer={<DrawerActions onClose={onClose} />}
      tabs={[{ id: 'overview', label: 'Overview' }, { id: 'access', label: 'Access' }, { id: 'activity', label: 'Activity' }]} tab={tab} onTab={setTab}>
      {tab === 'overview' && <div className="adm-identity adm-identity--large"><Avatar user={user} size={64} /><span className="adm-identity-text"><strong>{userLabel(user)}</strong><small>{user.artist_name ?? 'No artist name'}</small><AccountStatus invited={false} /></span></div>}
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          {tab === 'overview' && (
            <Collapsible label="Profile" icon={<AppIcon kind="user" size={12} />}>
              <div className="adm-field-pair">
                <TextInputRow label="Display Name" value={user.display_name ?? '—'} onChange={NOOP} readOnly maxLength={200} />
                <TextInputRow label="Artist / DJ Name" value={user.artist_name ?? '—'} onChange={NOOP} readOnly maxLength={200} />
              </div>
              <TextInputRow label="Email" value={user.email ?? '—'} onChange={NOOP} readOnly maxLength={320} />
              <dl className="adm-facts">
                <div className="adm-fact"><dt>Registered</dt><dd>{formatDate(user.created_at)}</dd></div>
                <div className="adm-fact"><dt>Last sign-in</dt><dd>{user.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'Never'}</dd></div>
              </dl>
              <TextInputRow label="User ID" value={user.id} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Profile Picture" value={user.avatar_url ?? '—'} onChange={NOOP} readOnly maxLength={1000} />
            </Collapsible>
          )}
          {tab === 'activity' && (
            <Collapsible label="Account" icon={<AppIcon kind="timeline" size={12} />}>
              <TextInputRow label="Account Created" value={formatDateTime(user.created_at)} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Last Updated" value={formatDateTime(user.updated_at)} onChange={NOOP} readOnly maxLength={64} />
              <TextInputRow label="Last Sign-In" value={user.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : 'Never signed in'} onChange={NOOP} readOnly maxLength={64} />
            </Collapsible>
          )}
          {tab === 'access' && (
            <>
              <Collapsible label="Beta Invite" icon={<AppIcon kind="mail" size={12} />}>
                {invite ? (
                  <>
                    <p className="adm-muted">{inviteState(invite)}{invite.note ? ` · ${invite.note}` : ''}. Withdrawing it does not remove this account.</p>
                    <div className="adm-inline-actions"><IconChipButton labeled icon={<AppIcon kind="close" size={12} color="currentColor" aria-hidden="true" />} disabled={invites.busy} onClick={() => void invites.remove(invite.email)} aria-label={`Withdraw the invite for ${invite.email}`}>Withdraw invite</IconChipButton></div>
                  </>
                ) : <p className="adm-muted">{invites.status === 'ready' ? 'There is no beta invite for this email.' : 'Invites are not loaded.'}</p>}
                <InviteFailure invites={invites} />
              </Collapsible>
              <Collapsible label="Danger Zone" icon={<AppIcon kind="warning" size={12} />}>
                <span className="rv-ctrl-description">Permanently deletes this user and everything they own, including stored files.</span>
                <IconChipButton labeled className="dv-icon-chip--danger" onClick={onDelete}>Delete User…</IconChipButton>
              </Collapsible>
            </>
          )}
        </div>
      </div>
    </AdminDrawer>
  )
}

/** An invited email with no account. */
function InviteDrawer({ invite, invites, onClose }: { invite: BetaInvite; invites: BetaInvites; onClose: () => void }) {
  return (
    <AdminDrawer label={`Beta invite for ${invite.email}`} eyebrow="Beta invite" title={invite.email} onClose={onClose}
      footer={<DrawerActions onClose={onClose}>
        <IconChipButton labeled className="dv-icon-chip--danger" icon={<AppIcon kind="delete" size={12} color="currentColor" aria-hidden="true" />} disabled={invites.busy} aria-label={`Withdraw the invite for ${invite.email}`} onClick={() => void invites.remove(invite.email).then(done => { if (done) onClose() })}>Withdraw invite</IconChipButton>
      </DrawerActions>}>
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          <Collapsible label="Beta Invite" icon={<AppIcon kind="mail" size={12} />}>
            <TextInputRow label="Email" value={invite.email} onChange={NOOP} readOnly maxLength={320} />
            <TextInputRow label="Note" value={invite.note ?? '—'} onChange={NOOP} readOnly maxLength={200} />
            <TextInputRow label="Invited" value={formatDateTime(invite.created_at)} onChange={NOOP} readOnly maxLength={64} />
            <TextInputRow label="Status" value={invite.accepted_at ? `Joined ${formatDate(invite.accepted_at)}; no account now` : 'Not signed up yet'} onChange={NOOP} readOnly maxLength={100} />
          </Collapsible>
          <InviteFailure invites={invites} />
        </div>
      </div>
    </AdminDrawer>
  )
}

/**
 * Who may join the private beta. Sign-up through the app is refused for any email not listed here (migration 0065); a listed email becomes
 * "Joined" when its account is created.
 */
function NewInviteDrawer({ invites, registeredEmails, onClose, onInvited }: { invites: BetaInvites; registeredEmails: ReadonlySet<string>; onClose: () => void; onInvited: () => void }) {
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const normalized = normalizeInviteEmail(email)
  const duplicate = invites.invites.some(invite => invite.email === normalized)
  const canAdd = !invites.busy && isValidInviteEmail(email) && !duplicate
  const add = async () => { if (canAdd && await invites.add(email, note)) onInvited() }
  return (
    <AdminDrawer label="Invite user" eyebrow="User Accounts" title="Invite user" onClose={onClose}
      footer={<DrawerActions onClose={onClose}><IconChipButton labeled tone="primary" disabled={!canAdd} onClick={() => void add()}>Invite</IconChipButton></DrawerActions>}>
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          <Collapsible label="Invite a Tester" icon={<AppIcon kind="mail" size={12} />}>
            <TextInputRow label="Email" value={email} onChange={setEmail} maxLength={320} placeholder="tester@example.com"
              description="They sign up in the app with this email. No email is sent: let them know yourself." />
            {email.trim() && !isValidInviteEmail(email) && <p className="adm-field-error" role="alert">Enter a full email address.</p>}
            {duplicate && <p className="adm-field-error" role="alert">{registeredEmails.has(normalized) ? 'This email is already invited and has an account.' : 'This email is already invited.'}</p>}
            <TextInputRow label="Note" value={note} onChange={setNote} maxLength={200} placeholder="Optional, for example: Tester 2, Cinema" />
          </Collapsible>
          <InviteFailure invites={invites} />
        </div>
      </div>
    </AdminDrawer>
  )
}

/** User directory: registered accounts and pending beta invites. A user can be permanently deleted (with typed-email confirmation); no editing or suspending. */
export function UsersTab() {
  const [users, setUsers] = useState<readonly AdminUser[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<AccountView>('all')
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sortKey, setSortKey] = useState<UserSortKey>('created')
  const [direction, setDirection] = useState<SortDirection>('desc')
  const [open, setOpen] = useState<OpenDrawer>(null)
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const [deletedMessage, setDeletedMessage] = useState<string | null>(null)
  const invites = useBetaInvites()

  const load = useCallback(() => {
    setStatus('loading'); setError(null)
    loadAdminUsers().then(rows => { setUsers(rows); setStatus('ready') }).catch((reason: Error) => { setError(reason.message); setStatus('error') })
  }, [])
  useEffect(load, [load])

  const registeredEmails = useMemo(() => new Set(users.map(user => normalizeInviteEmail(user.email ?? ''))), [users])
  const pending = useMemo(() => invites.invites.filter(invite => !registeredEmails.has(invite.email)).map(invitedAccount), [invites.invites, registeredEmails])
  const visible = useMemo(() => {
    // The date filter is about registration, which an invite has not done.
    const invited = from || to ? [] : pending
    const rows: Account[] = view === 'registered' ? [...users] : view === 'invited' ? invited : [...users, ...invited]
    return sortUsers(filterUsers(rows, { query, registeredFrom: from, registeredTo: to }), sortKey, direction) as Account[]
  }, [users, pending, view, query, from, to, sortKey, direction])

  const sortBy = (key: UserSortKey) => {
    if (key === sortKey) setDirection(current => (current === 'asc' ? 'desc' : 'asc'))
    else { setSortKey(key); setDirection(NEWEST_FIRST.includes(key) ? 'desc' : 'asc') }
  }
  const openAccount = (account: Account) => setOpen(account.invite ? { kind: 'invite', email: account.invite.email } : { kind: 'user', id: account.id })
  const openUser = open?.kind === 'user' ? users.find(user => user.id === open.id) ?? null : null
  const openInvite = open?.kind === 'invite' ? invites.invites.find(invite => invite.email === open.email) ?? null : null
  const total = view === 'registered' ? users.length : view === 'invited' ? pending.length : users.length + pending.length

  const drawer = open?.kind === 'new-invite'
    ? <NewInviteDrawer invites={invites} registeredEmails={registeredEmails} onClose={() => setOpen(null)} onInvited={() => { setView('invited'); setOpen(null) }} />
    : openInvite ? <InviteDrawer key={openInvite.email} invite={openInvite} invites={invites} onClose={() => setOpen(null)} />
      : openUser ? <UserDrawer key={openUser.id} user={openUser} invite={invites.invites.find(invite => invite.email === normalizeInviteEmail(openUser.email ?? '')) ?? null} invites={invites} onClose={() => setOpen(null)} onDelete={() => setDeleting(openUser)} />
        : null

  return (
    <>
      <AdminPage crumb="User Accounts" title="User Accounts" description="Manage registered users and who is invited to the private beta."
        action={<AdminPrimaryAction onClick={() => setOpen({ kind: 'new-invite' })}>Invite user</AdminPrimaryAction>} drawer={drawer}
        footer={<>
          <span className="adm-count" role="status" aria-live="polite"><strong>{visible.length.toLocaleString()}</strong> of {total.toLocaleString()} shown</span>
          <span><strong>{users.length.toLocaleString()}</strong> registered · <strong>{pending.length.toLocaleString()}</strong> invited</span>
        </>}>
        <UnderlineTabs ariaLabel="Filter accounts by status" activeTab={view} onChange={setView} className="adm-view-tabs dv-underline-tabs--wrap"
          tabs={[{ id: 'all', label: 'All accounts' }, { id: 'registered', label: 'Active' }, { id: 'invited', label: 'Invited' }]} />
        <div className="adm-toolbar">
          <LibrarySearchRow value={query} onChange={setQuery} placeholder="Search accounts…" label="Search users" clearable className="adm-search" />
          <FiltersButton open={filtersOpen} count={(from ? 1 : 0) + (to ? 1 : 0)} controls="adm-user-filters" onToggle={() => setFiltersOpen(value => !value)} />
          <div className="adm-toolbar-end">
            <SortControl id="adm-user-sort" label="Sort accounts" value={sortKey} options={SORTS} direction={direction} onChange={value => sortBy(value as UserSortKey)} onDirection={() => setDirection(current => (current === 'asc' ? 'desc' : 'asc'))} />
          </div>
        </div>
        {filtersOpen && (
          <div className="adm-filterbox" id="adm-user-filters">
            <div className="adm-date"><span id="adm-registered-from-label">Registered from</span><DatePicker value={from} max={to || undefined} onChange={setFrom} ariaLabelledBy="adm-registered-from-label" placeholder="Any date" size="dense" className="adm-date-picker" /></div>
            <div className="adm-date"><span id="adm-registered-to-label">to</span><DatePicker value={to} min={from || undefined} onChange={setTo} ariaLabelledBy="adm-registered-to-label" placeholder="Any date" size="dense" menuAlign="end" className="adm-date-picker" /></div>
            <IconChipButton labeled disabled={!from && !to} onClick={() => { setFrom(''); setTo('') }}>Clear filters</IconChipButton>
          </div>
        )}
        {deletedMessage && <NoticeCard tone="success" title="User deleted" role="status" onDismiss={() => setDeletedMessage(null)}>{deletedMessage}</NoticeCard>}
        {status === 'error' && <NoticeCard tone="warning" title="Users could not be loaded" role="alert">{error} <IconChipButton onClick={load}>Try again</IconChipButton></NoticeCard>}
        {invites.status === 'error' && <InviteFailure invites={invites} />}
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
                  <th scope="col">Status</th>
                  <th scope="col" className="adm-col-actions"><span className="adm-visually-hidden">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map(account => {
                  const selected = open?.kind === 'user' ? open.id === account.id : open?.kind === 'invite' && open.email === account.invite?.email
                  return (
                    <tr key={account.id} data-account-id={account.id} className={selected ? 'is-selected' : undefined} onClick={() => openAccount(account)}>
                      <td>
                        <button type="button" className="adm-row-button adm-identity" aria-label={`Open ${userLabel(account)}`} onClick={event => { event.stopPropagation(); openAccount(account) }}>
                          <Avatar user={account} />
                          <span className="adm-identity-text"><strong>{userLabel(account)}</strong><small>{account.invite ? account.invite.note ?? 'Beta invite' : account.artist_name ?? '—'}</small></span>
                        </button>
                      </td>
                      <td className="adm-ellipsis" title={account.email ?? undefined}>{account.email ?? '—'}</td>
                      <td>{account.invite ? '—' : formatDate(account.created_at)}</td>
                      <td>{account.last_sign_in_at ? formatDate(account.last_sign_in_at) : '—'}</td>
                      <td><AccountStatus invited={Boolean(account.invite)} /></td>
                      <td className="adm-cell-actions"><RowOpenButton label={`Show details for ${userLabel(account)}`} expanded={Boolean(selected)} onOpen={() => openAccount(account)} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {visible.length === 0 && <p className="adm-empty">{total === 0 ? (view === 'invited' ? 'No one is waiting on an invite.' : 'No users yet.') : 'No accounts match.'}</p>}
          </div>
        )}
      </AdminPage>
      {deleting && <DeleteUserDialog user={deleting} onCancel={() => setDeleting(null)} onDeleted={message => { setDeleting(null); setOpen(null); setDeletedMessage(message); load(); invites.load() }} />}
    </>
  )
}

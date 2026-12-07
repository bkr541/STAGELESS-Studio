import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { ConfirmDialog } from '../../../components/vyzualz/react/controls/ConfirmDialog'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { NoticeCard } from '../../../components/vyzualz/react/controls/NoticeCard'
import { UnderlineTabs } from '../../../components/vyzualz/react/controls/UnderlineTabs'
import { Collapsible, TextAreaRow, TextInputRow, ToggleRow } from '../../../components/vyzualz/react/ReactControlRows'
import type { Announcement } from '../../announcements/announcements'
import '../../announcements/announcements.css'
import { DatePicker } from '../../../components/shared/DatePicker'
import { DateTimeRow } from '../AdminFields'
import { AdminDrawer, AdminPage, AdminPrimaryAction, DiscardChangesDialog, DrawerActions, FiltersButton, RowOpenButton, SortControl } from '../AdminPage'
import { formatDate, formatDateTime } from '../formatting'
import {
  announcementState, draftFromAnnouncement, emptyDraft, validateDraft,
  type AnnouncementDraft, type AnnouncementErrors, type AnnouncementState, type AnnouncementStats,
} from './announcementForm'
import { quoted } from '../noticeNames'
import { deleteAnnouncement, loadAnnouncements, loadAnnouncementStats, saveAnnouncement, setAnnouncementActive, uploadAnnouncementImage } from './messagesApi'

const LABEL: Readonly<Record<AnnouncementState, string>> = { active: 'Active', scheduled: 'Scheduled', inactive: 'Inactive' }
const STATUS_STYLE: Readonly<Record<AnnouncementState, string>> = { active: 'published', scheduled: 'draft', inactive: 'unset' }
type StateFilter = 'all' | AnnouncementState
type DrawerTab = 'overview' | 'scheduling' | 'media'
type SortKey = 'publish' | 'title'
const SORTS: { value: SortKey; label: string }[] = [{ value: 'publish', label: 'Sort: Publish date' }, { value: 'title', label: 'Sort: Title' }]
/** Which drawer tab shows each field, so a Save that is refused can open the tab with the problem. */
const FIELD_TAB: Readonly<Record<keyof AnnouncementErrors, DrawerTab>> = { title: 'overview', body: 'overview', isActive: 'scheduling', publishAt: 'scheduling', imageUrl: 'media', linkLabel: 'media', linkUrl: 'media' }

function State({ state }: { state: AnnouncementState }) {
  return <span className="adm-status" data-status={STATUS_STYLE[state]}>{LABEL[state]}</span>
}

function Stats({ stats }: { stats: AnnouncementStats | undefined }) {
  if (!stats) return <p className="adm-muted">No acknowledgment figures yet.</p>
  return (
    <dl className="adm-stats" aria-label="Acknowledgment statistics">
      <div><dt>Eligible</dt><dd>{stats.eligible.toLocaleString()}</dd></div>
      <div><dt>Acknowledged</dt><dd>{stats.acknowledged.toLocaleString()}</dd></div>
      <div><dt>Not yet</dt><dd>{stats.pending.toLocaleString()}</dd></div>
    </dl>
  )
}

/** The draft as the dialog users get will show it. */
function Preview({ draft }: { draft: AnnouncementDraft }) {
  return (
    <div className="adm-ann-preview" role="group" aria-label="Preview of what users see">
      {draft.imageUrl && <img className="ann-image" src={draft.imageUrl} alt="" />}
      <h4>{draft.title.trim() || 'Untitled announcement'}</h4>
      <span className="ann-body">{draft.body.trim() || 'Your message appears here.'}</span>
      {draft.linkLabel.trim() && <span className="ann-link">{draft.linkLabel}</span>}
    </div>
  )
}

/** In-app announcements: write, activate and deactivate, edit and delete them, and see who has acknowledged each. */
export function MessagesTab() {
  const [items, setItems] = useState<readonly Announcement[]>([])
  const [stats, setStats] = useState<ReadonlyMap<string, AnnouncementStats>>(new Map())
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [stateFilter, setStateFilter] = useState<StateFilter>('all')
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sort, setSort] = useState<SortKey>('publish')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [editingId, setEditingId] = useState<string | 'new' | null>(null)
  const [tab, setTab] = useState<DrawerTab>('overview')
  const [draft, setDraft] = useState<AnnouncementDraft>(() => emptyDraft())
  /** The draft as last opened or saved: closing asks first when the form no longer matches it. */
  const [clean, setClean] = useState<AnnouncementDraft>(draft)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(() => {
    setStatus('loading'); setError(null)
    Promise.all([loadAnnouncements(), loadAnnouncementStats()])
      .then(([rows, counts]) => { setItems(rows); setStats(new Map(counts.map(entry => [entry.announcement_id, entry]))); setStatus('ready') })
      .catch((reason: Error) => { setError(reason.message); setStatus('error') })
  }, [])
  useEffect(load, [load])

  const errors = useMemo(() => validateDraft(draft), [draft])
  const begin = (id: string | 'new', next: AnnouncementDraft) => { setEditingId(id); setDraft(next); setClean(next); setTab('overview'); setShowErrors(false); setNotice(null) }
  const startNew = () => begin('new', emptyDraft())
  const startEdit = (item: Announcement) => begin(item.id, draftFromAnnouncement(item))
  const patch = (value: Partial<AnnouncementDraft>) => setDraft(current => ({ ...current, ...value }))
  const dirty = editingId !== null && JSON.stringify(draft) !== JSON.stringify(clean)
  const requestClose = () => { if (dirty) setConfirmDiscard(true); else setEditingId(null) }

  const run = async (work: () => Promise<void>, failed: string) => {
    setBusy(true); setNotice(null)
    try { await work() } catch (reason) { setNotice(`${failed} ${reason instanceof Error ? reason.message : 'That did not work.'}`) } finally { setBusy(false) }
  }

  const save = () => {
    setShowErrors(true)
    const firstError = Object.keys(errors)[0] as keyof AnnouncementErrors | undefined
    if (firstError) { setTab(FIELD_TAB[firstError]); return }
    void run(async () => {
      const saved = await saveAnnouncement(editingId === 'new' ? null : editingId, draft)
      setItems(current => (editingId === 'new' ? [saved, ...current] : current.map(item => (item.id === saved.id ? saved : item))))
      setEditingId(saved.id)
      setClean(draft)
      load()
    }, `Announcement ${quoted(draft.title.trim())} was not saved.`)
  }
  const toggle = (item: Announcement) => run(async () => {
    const saved = await setAnnouncementActive(item.id, !item.is_active)
    setItems(current => current.map(entry => (entry.id === saved.id ? saved : entry)))
    if (editingId === saved.id) { patch({ isActive: saved.is_active }); setClean(current => ({ ...current, isActive: saved.is_active })) }
  }, `Announcement ${quoted(item.title)} was not ${item.is_active ? 'deactivated' : 'activated'}.`)
  const upload = (file: File | undefined) => {
    if (!file) return
    void run(async () => { patch({ imageUrl: await uploadAnnouncementImage(file) }) }, `Image ${quoted(file.name)} was not uploaded.`)
    if (fileRef.current) fileRef.current.value = ''
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    // The date pickers give whole days in the viewer's local time, so the range runs from the start of one to the end of the other.
    const earliest = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity
    const latest = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity
    const matched = items.filter(item => {
      const published = new Date(item.publish_at).getTime()
      return (stateFilter === 'all' || announcementState(item) === stateFilter) && (!needle || `${item.title} ${item.body}`.toLowerCase().includes(needle))
        && published >= earliest && published <= latest
    })
    const sign = direction === 'asc' ? 1 : -1
    return [...matched].sort((a, b) => sign * (sort === 'title' ? a.title.localeCompare(b.title) : new Date(a.publish_at).getTime() - new Date(b.publish_at).getTime()))
  }, [items, stateFilter, query, from, to, sort, direction])
  const editing = editingId && editingId !== 'new' ? items.find(item => item.id === editingId) ?? null : null
  const heading = editingId === 'new' ? 'New Announcement' : 'Edit Announcement'

  const drawer = editingId === null ? null : (
    <AdminDrawer label={heading} eyebrow={heading} title={draft.title.trim() || 'Untitled announcement'} onClose={requestClose}
      tabs={[{ id: 'overview', label: 'Overview' }, { id: 'scheduling', label: 'Scheduling' }, { id: 'media', label: 'Media & link' }]} tab={tab} onTab={setTab}
      footer={<>
        {editing && <div className="adm-drawer-actions adm-drawer-actions--start">
          <IconChipButton labeled className="dv-icon-chip--danger" disabled={busy} onClick={() => setPendingDelete(editing)}>Delete</IconChipButton>
          <IconChipButton labeled icon={<AppIcon kind={editing.is_active ? 'eyeOff' : 'eye'} size={12} color="currentColor" aria-hidden="true" />} disabled={busy} onClick={() => void toggle(editing)}>{editing.is_active ? 'Deactivate' : 'Activate'}</IconChipButton>
        </div>}
        <DrawerActions onClose={requestClose} busy={busy}><IconChipButton labeled tone="primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</IconChipButton></DrawerActions>
      </>}>
      {notice && <NoticeCard tone="warning" title="Not saved" role="alert">{notice}</NoticeCard>}
      <div className="rv-inspector">
        <div className="rv-ctrl-group">
          {tab === 'overview' && (
            <>
              <Collapsible label="Message" icon={<AppIcon kind="text" size={12} />}>
                <TextInputRow label="Title" value={draft.title} onChange={value => patch({ title: value })} maxLength={160} placeholder="What is new" />
                {showErrors && errors.title && <p className="adm-field-error" role="alert">{errors.title}</p>}
                <TextAreaRow label="Message" value={draft.body} onChange={value => patch({ body: value })} rows={5} spellCheck placeholder="Tell users about the feature" error={showErrors ? errors.body : null} />
                <DateTimeRow label="Publish Date" value={draft.publishAt} onChange={value => patch({ publishAt: value })} description="Your local time. Nobody sees it before this moment." />
                {showErrors && errors.publishAt && <p className="adm-field-error" role="alert">{errors.publishAt}</p>}
                <ToggleRow label="Active" value={draft.isActive} onChange={value => patch({ isActive: value })} description="Only active, published announcements are shown to users." />
                <TextInputRow label="Button Label" value={draft.linkLabel} onChange={value => patch({ linkLabel: value })} maxLength={40} placeholder="Optional, for example: See what is new" />
              </Collapsible>
              <Collapsible label="Preview" icon={<AppIcon kind="eye" size={12} />}><Preview draft={draft} /></Collapsible>
            </>
          )}
          {tab === 'scheduling' && (
            <>
              <Collapsible label="Schedule" icon={<AppIcon kind="timeline" size={12} />}>
                <DateTimeRow label="Publish Date" value={draft.publishAt} onChange={value => patch({ publishAt: value })} description="Your local time. Nobody sees it before this moment." />
                {showErrors && errors.publishAt && <p className="adm-field-error" role="alert">{errors.publishAt}</p>}
                <ToggleRow label="Active" value={draft.isActive} onChange={value => patch({ isActive: value })} description="Only active, published announcements are shown to users." />
              </Collapsible>
              {editing && <Collapsible label="Acknowledgments" icon={<AppIcon kind="people" size={12} />}><Stats stats={stats.get(editing.id)} /></Collapsible>}
            </>
          )}
          {tab === 'media' && (
            <>
              <Collapsible label="Image (optional)" icon={<AppIcon kind="image" size={12} />}>
                <TextInputRow label="Image Address" value={draft.imageUrl} onChange={value => patch({ imageUrl: value })} maxLength={1000} placeholder="https://" />
                {showErrors && errors.imageUrl && <p className="adm-field-error" role="alert">{errors.imageUrl}</p>}
                <div className="adm-inline-actions">
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={event => upload(event.target.files?.[0])} aria-label="Choose an image to upload" />
                  <IconChipButton labeled disabled={busy} onClick={() => fileRef.current?.click()}>Upload Image</IconChipButton>
                  {draft.imageUrl && <IconChipButton labeled onClick={() => patch({ imageUrl: '' })}>Remove</IconChipButton>}
                </div>
                {draft.imageUrl && <img className="adm-preview" src={draft.imageUrl} alt="Announcement preview" />}
              </Collapsible>
              <Collapsible label="Button (optional)" icon={<AppIcon kind="open" size={12} />}>
                <TextInputRow label="Button Label" value={draft.linkLabel} onChange={value => patch({ linkLabel: value })} maxLength={40} placeholder="See what is new" />
                {showErrors && errors.linkLabel && <p className="adm-field-error" role="alert">{errors.linkLabel}</p>}
                <TextInputRow label="Button Address" value={draft.linkUrl} onChange={value => patch({ linkUrl: value })} maxLength={1000} placeholder="https://" />
                {showErrors && errors.linkUrl && <p className="adm-field-error" role="alert">{errors.linkUrl}</p>}
              </Collapsible>
            </>
          )}
        </div>
      </div>
    </AdminDrawer>
  )

  return (
    <>
      <AdminPage crumb="Message Center" title="Message Center" description="Create, schedule and manage in-app announcements."
        action={<AdminPrimaryAction onClick={startNew}>New announcement</AdminPrimaryAction>} drawer={drawer}
        footer={<span className="adm-count" role="status"><strong>{visible.length}</strong> of {items.length} announcement{items.length === 1 ? '' : 's'}</span>}>
        <UnderlineTabs ariaLabel="Filter announcements by status" activeTab={stateFilter} onChange={setStateFilter} className="adm-view-tabs dv-underline-tabs--wrap"
          tabs={[{ id: 'all', label: 'All announcements' }, { id: 'active', label: 'Active' }, { id: 'scheduled', label: 'Scheduled' }, { id: 'inactive', label: 'Inactive' }]} />
        <div className="adm-toolbar">
          <LibrarySearchRow value={query} onChange={setQuery} placeholder="Search messages…" label="Search announcements" clearable className="adm-search" />
          <FiltersButton open={filtersOpen} count={(from ? 1 : 0) + (to ? 1 : 0)} controls="adm-message-filters" onToggle={() => setFiltersOpen(value => !value)} />
          <div className="adm-toolbar-end">
            <SortControl id="adm-message-sort" label="Sort announcements" value={sort} options={SORTS} direction={direction} onChange={value => setSort(value as SortKey)} onDirection={() => setDirection(current => (current === 'asc' ? 'desc' : 'asc'))} />
          </div>
        </div>
        {filtersOpen && (
          <div className="adm-filterbox" id="adm-message-filters">
            <div className="adm-date"><span id="adm-publish-from-label">Publish from</span><DatePicker value={from} max={to || undefined} onChange={setFrom} ariaLabelledBy="adm-publish-from-label" placeholder="Any date" size="dense" className="adm-date-picker" /></div>
            <div className="adm-date"><span id="adm-publish-to-label">to</span><DatePicker value={to} min={from || undefined} onChange={setTo} ariaLabelledBy="adm-publish-to-label" placeholder="Any date" size="dense" menuAlign="end" className="adm-date-picker" /></div>
            <IconChipButton labeled disabled={!from && !to} onClick={() => { setFrom(''); setTo('') }}>Clear filters</IconChipButton>
          </div>
        )}
        {status === 'error' && <NoticeCard tone="warning" title="Announcements could not be loaded" role="alert">{error} <IconChipButton onClick={load}>Try again</IconChipButton></NoticeCard>}
        {status === 'loading' && <p className="adm-empty" role="status">Loading announcements…</p>}
        {status === 'ready' && items.length === 0 && <p className="adm-empty">No announcements yet. Create one to show users what is new.</p>}
        {items.length > 0 && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th scope="col">Announcement</th><th scope="col">Status</th><th scope="col">Publish date</th><th scope="col">Type</th><th scope="col" className="adm-col-actions"><span className="adm-visually-hidden">Details</span></th></tr></thead>
              <tbody>
                {visible.map(item => {
                  return (
                    <tr key={item.id} data-announcement-id={item.id} className={editingId === item.id ? 'is-selected' : undefined} onClick={() => startEdit(item)}>
                      <td className="adm-cell-wide">
                        <button type="button" className="adm-row-button adm-identity" aria-label={`Edit ${item.title}`} onClick={event => { event.stopPropagation(); startEdit(item) }}>
                          <span className="adm-identity-icon" aria-hidden="true"><AppIcon kind="mail" size={14} color="currentColor" /></span>
                          <span className="adm-identity-text"><strong>{item.title}</strong><small>{LABEL[announcementState(item)]} · Announcement</small></span>
                        </button>
                      </td>
                      <td><State state={announcementState(item)} /></td>
                      <td title={formatDateTime(item.publish_at)}>{formatDate(item.publish_at)}</td>
                      <td>In-app</td>
                      <td className="adm-cell-actions"><RowOpenButton label={`Show details for ${item.title}`} expanded={editingId === item.id} onOpen={() => startEdit(item)} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {visible.length === 0 && <p className="adm-empty">No announcements match.</p>}
          </div>
        )}
      </AdminPage>
      {confirmDiscard && <DiscardChangesDialog onKeep={() => setConfirmDiscard(false)} onDiscard={() => { setConfirmDiscard(false); setEditingId(null) }} />}
      {pendingDelete && (
        <ConfirmDialog
          title="Delete announcement?"
          message={<>“{pendingDelete.title}” will be removed for everyone, along with its acknowledgments. This cannot be undone.</>}
          confirmLabel="Delete" busy={busy}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            const target = pendingDelete
            void run(async () => {
              await deleteAnnouncement(target.id)
              setItems(current => current.filter(item => item.id !== target.id))
              if (editingId === target.id) setEditingId(null)
            }, `Announcement ${quoted(target.title)} was not deleted.`).then(() => setPendingDelete(null))
          }}
        />
      )}
    </>
  )
}

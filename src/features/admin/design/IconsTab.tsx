import { useMemo, useState } from 'react'
import { AppIcon } from '../../../components/shared/icons/AppIcon'
import { IconChipButton } from '../../../components/vyzualz/react/controls/IconChipButton'
import { LibrarySearchRow } from '../../../components/vyzualz/react/controls/LibrarySearchRow'
import { LibraryViewToggle, type LibraryView } from '../../../components/vyzualz/react/controls/LibraryViewToggle'
import { UnderlineDropdown } from '../../../components/vyzualz/react/controls/UnderlineDropdown'
import { DrawerNotice } from '../../../components/vyzualz/shared/DrawerNotice'
import { downloadBlob } from '../../../utils/wavExport'
import { AdminPage } from '../AdminPage'
import { iconZip } from './exportIcons'
import { IconStates } from './IconStates'
import { ICON_CATALOG, ICON_SETS, type IconEntry } from './iconCatalog'
import usage from './iconUsage.generated.json'

/** The pages whose code can show each icon, written by `npm run icons:usage`. */
const ICON_PAGES: Readonly<Record<string, readonly string[]>> = usage.icons
const NO_PAGE = 'none'
const pagesOf = (id: string) => ICON_PAGES[id] ?? []
const pageText = (id: string) => pagesOf(id).join(', ') || 'Not on any page'

/** The icons marked Published: a review note kept in this browser only. */
const PUBLISHED_KEY = 'stageless:published-icons'
function readPublished(): ReadonlySet<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PUBLISHED_KEY) ?? '[]')
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [])
  } catch { return new Set() }
}

/** Design → Icons: every icon the app displays, as a list or a grid, with all of their .svg files to download. */
export function IconsTab() {
  const [view, setView] = useState<LibraryView>('list')
  const [query, setQuery] = useState('')
  const [set, setSet] = useState('all')
  const [page, setPage] = useState('all')
  const [error, setError] = useState<string | null>(null)
  const [published, setPublished] = useState(readPublished)
  /** The icons ticked for export. */
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const check = (ids: readonly string[], on: boolean) => {
    const next = new Set(checked)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    setChecked(next)
  }
  const publish = (id: string, on: boolean) => {
    const next = new Set(published)
    if (on) next.add(id)
    else next.delete(id)
    setPublished(next)
    try { localStorage.setItem(PUBLISHED_KEY, JSON.stringify([...next])) }
    catch { /* Storage is full or blocked: the mark lasts until the page is closed. */ }
  }
  const publishedBox = (icon: IconEntry) => (
    <input className="adm-checkbox" type="checkbox" aria-label={`${icon.name} published`}
      checked={published.has(icon.id)}
      title="Reviewed and marked for production use"
      onChange={event => publish(icon.id, event.target.checked)} />
  )
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return ICON_CATALOG.filter(icon => (set === 'all' || icon.set === set)
      && (page === 'all' || (page === NO_PAGE ? pagesOf(icon.id).length === 0 : pagesOf(icon.id).includes(page)))
      && `${icon.name} ${icon.key} ${icon.source}`.toLowerCase().includes(needle))
  }, [query, set, page])
  const allShownChecked = shown.length > 0 && shown.every(icon => checked.has(icon.id))
  const exportIconFiles = () => {
    setError(null)
    const picked = ICON_CATALOG.filter(icon => checked.has(icon.id))
    try { downloadBlob(iconZip(picked.length ? picked : ICON_CATALOG), picked.length ? 'stageless-icons-selected.zip' : 'stageless-icons.zip') }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The icons could not be exported.') }
  }
  return (
    <AdminPage crumb="Design / Icons" title="Icons" description="Every icon the app displays."
      action={<IconChipButton labeled tone="primary" onClick={exportIconFiles} icon={<AppIcon kind="download" size={12} color="currentColor" />}>{checked.size ? `Export selected (${checked.size})` : 'Export SVGs'}</IconChipButton>}
      footer={<span className="adm-count" role="status" aria-live="polite"><strong>{shown.length}</strong> of {ICON_CATALOG.length} icons</span>}>
      {error && <DrawerNotice tone="error" title="Icons were not exported" role="alert">{error}</DrawerNotice>}
      <div className="adm-toolbar">
        <LibrarySearchRow value={query} onChange={setQuery} placeholder="Search icons…" label="Search icons" clearable className="adm-search" />
        <UnderlineDropdown id="adm-icon-set" className="adm-toolbar-filter adm-icon-filter" value={set} onChange={setSet} ariaLabel="Filter by set" menuLabel="Set" title="Set" size="dense" showDescriptions={false}
          options={[{ value: 'all', label: 'All sets' }, ...ICON_SETS.map(value => ({ value, label: value }))]} />
        <UnderlineDropdown id="adm-icon-page" className="adm-toolbar-filter adm-icon-filter adm-icon-filter--page" value={page} onChange={setPage} ariaLabel="Filter by page" menuLabel="Page" title="Page" size="dense" showDescriptions={false}
          options={[{ value: 'all', label: 'All pages' }, ...usage.pages.map(value => ({ value, label: value })), { value: NO_PAGE, label: 'Not on any page' }]} />
        <div className="adm-toolbar-end"><LibraryViewToggle view={view} onChange={setView} /></div>
      </div>
      <div className="adm-table-wrap adm-list">
        {shown.length === 0 ? <p className="adm-empty">No icons match.</p> : view === 'list' ? (
          <table className="adm-table adm-icon-table">
            <thead><tr>
              <th scope="col" className="adm-cell-check">
                <input className="adm-checkbox" type="checkbox" aria-label="Select all shown icons for export" checked={allShownChecked}
                  ref={node => { if (node) node.indeterminate = !allShownChecked && shown.some(icon => checked.has(icon.id)) }}
                  onChange={() => check(shown.map(icon => icon.id), !allShownChecked)} />
              </th>
              <th scope="col">Icon</th><th scope="col">States</th><th scope="col">Set</th><th scope="col">Page</th><th scope="col">File type</th><th scope="col">Source</th><th scope="col">Published</th></tr></thead>
            <tbody>
              {shown.map(icon => (
                <tr key={icon.id} data-icon-id={icon.id}>
                  <td className="adm-cell-check">
                    <input className="adm-checkbox" type="checkbox" aria-label={`Select ${icon.name} for export`} checked={checked.has(icon.id)}
                      onChange={event => check([icon.id], event.target.checked)} />
                  </td>
                  <td>
                    <span className="adm-identity">
                      <span className="adm-icon-preview" aria-hidden="true">{icon.preview()}</span>
                      <span className="adm-identity-text"><strong>{icon.name}</strong><small>{icon.key}</small></span>
                    </span>
                  </td>
                  <td className="adm-icon-states-cell"><IconStates icon={icon} /></td>
                  <td>{icon.set}</td>
                  <td className="adm-icon-pages">{pageText(icon.id)}</td>
                  <td>{icon.svg ? 'SVG file' : 'Drawn in code'}</td>
                  <td className="adm-cell-wide" title={icon.source}>{icon.source}</td>
                  <td className="adm-icon-published">{publishedBox(icon)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <ul className="adm-icon-grid">
            {shown.map(icon => (
              <li key={icon.id} data-icon-id={icon.id} title={`${icon.name} · ${pageText(icon.id)} · ${icon.source}`}>
                <span className="adm-icon-preview" aria-hidden="true">{icon.preview()}</span>
                <strong>{icon.name}</strong>
                <small>{icon.set}</small>
                <IconStates icon={icon} />
                <label className="adm-icon-published">{publishedBox(icon)}<span>Published</span></label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminPage>
  )
}

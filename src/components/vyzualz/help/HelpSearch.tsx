import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { AppIcon } from '../../shared/icons/AppIcon'
import { InfoPopover } from '../../shared/InfoPopover'
import { LibrarySearchRow } from '../react/controls/LibrarySearchRow'
import { helpDetailSections } from './helpDetailSections'
import { HELP_SEARCH_ENTRIES, type HelpSearchEntry } from './helpSearchEntries'
import { useMediaSearchEntries } from './mediaSearchEntries'
import { searchHelpEntries } from './searchHelpEntries'
import './HelpSearch.css'


/** Help topics plus the library's media, the two things the search indexes. */
export function useHelpSearchEntries(): readonly HelpSearchEntry[] {
  const mediaEntries = useMediaSearchEntries()
  return useMemo(() => [...HELP_SEARCH_ENTRIES, ...mediaEntries], [mediaEntries])
}

/** The navigation rail's search: an icon that opens a popover floating in the centre of the window. Type a word and the matching help topics and media
 * items are listed under the field; choosing one opens a detail popover next to the list. It is the place to look things up. */
export function HelpSearch({ entries = HELP_SEARCH_ENTRIES, onSelect, className = '' }: {
  entries?: readonly HelpSearchEntry[]
  /** Called when a topic is chosen, as well as opening its detail popover. */
  onSelect?: (entry: HelpSearchEntry) => void
  className?: string
}) {
  const baseId = useId()
  const listId = `${baseId}-list`
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [detail, setDetail] = useState<HelpSearchEntry | null>(null)
  const results = useMemo(() => searchHelpEntries(query, entries), [query, entries])
  const hasQuery = query.trim() !== ''
  const optionId = (index: number) => `${listId}-option-${index}`
  const close = () => { setOpen(false); setDetail(null) }

  useEffect(() => { if (open) inputRef.current?.focus() }, [open])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return
      // The detail popover is portaled too; a press inside it must not close the search.
      if ((target as Element).closest?.('.hs-detail-popover')) return
      close()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [open])

  useEffect(() => {
    if (open && hasQuery) panelRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [active, open, hasQuery])

  const choose = (entry: HelpSearchEntry) => {
    setDetail(entry)
    onSelect?.(entry)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (detail) setDetail(null)
      else { close(); buttonRef.current?.focus() }
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!hasQuery) return
      event.preventDefault()
      if (results.length > 0) setActive(current => (current + (event.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length)
      return
    }
    if (event.key === 'Enter' && hasQuery && results[active]) {
      event.preventDefault()
      choose(results[active])
    }
  }

  return <>
    <button
      ref={buttonRef}
      type="button"
      className={`vsm-settings-btn vz-header-status-chip vz-header-chip vz-header-chip--square az-sidebar-search ${className}`.trim()}
      onClick={() => (open ? close() : setOpen(true))}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label="Search"
      title="Search"
    >
      <AppIcon kind="search" size={24} />
    </button>
    {open && createPortal(
      <>
      <div className="hs-backdrop" aria-hidden="true" />
      <div ref={panelRef} className="hs-panel" role="dialog" aria-label="Search">
        <div className="hs-field">
          <LibrarySearchRow
            value={query}
            onChange={value => { setQuery(value); setActive(0); setDetail(null) }}
            placeholder="Search help topics and media"
            label="Search help"
            clearable
            inputRef={inputRef}
            onKeyDown={onKeyDown}
            inputProps={{
              role: 'combobox',
              autoComplete: 'off',
              'aria-autocomplete': 'list',
              'aria-expanded': hasQuery,
              'aria-controls': hasQuery ? listId : undefined,
              'aria-activedescendant': hasQuery && results[active] ? optionId(active) : undefined,
            }}
          />
        </div>
        {!hasQuery
          ? <p className="hs-empty" role="status">Type to search help topics and media.</p>
          : results.length === 0
            ? <p className="hs-empty" role="status">No help topics match “{query.trim()}”.</p>
            : <ul id={listId} className="hs-list" role="listbox" aria-label="Help topics">
                {results.map((entry, index) => <li
                  key={entry.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === active}
                  className="hs-option"
                  data-active={index === active || undefined}
                  onMouseDown={event => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(entry)}
                >
                  <span className="hs-option-head"><span className="hs-option-title">{entry.title}</span><span className="hs-option-category">{entry.category}</span></span>
                  <span className="hs-option-summary">{entry.summary}</span>
                </li>)}
              </ul>}
      </div>
      </>,
      document.body,
    )}
    <InfoPopover
      open={open && detail != null}
      anchorRef={panelRef}
      onOpenChange={next => { if (!next) setDetail(null) }}
      title={detail?.title ?? ''}
      description={detail?.summary}
      sections={detail ? helpDetailSections(detail) : []}
      footer={detail ? (detail.footer ?? `Help topic · ${detail.category}`) : undefined}
      placement="right"
      align="start"
      width={340}
      showBackdrop={false}
      dismissOnOutsidePress={false}
      restoreFocusOnClose={false}
      className="hs-detail-popover"
      closeLabel="Close help topic"
    />
  </>
}

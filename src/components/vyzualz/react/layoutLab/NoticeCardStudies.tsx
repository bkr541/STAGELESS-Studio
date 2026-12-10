import { Fragment } from 'react'
import { AppIcon } from '../../../shared/icons/AppIcon'
import { IconChipButton } from '../controls/IconChipButton'
import { NoticeCard, NoticeDetailList, type NoticeCardTone } from '../controls/NoticeCard'
import { DualRailCollapsible } from '../DualRailCollapsible'
import dualRailStyles from '../DualRailCollapsible.css?inline'
import iconStyles from '../../../shared/icons/appIcon.css?inline'
import canonicalStyles from '../controls/canonicalControls.css?inline'
import drawerStyles from '../../shared/notificationDrawer.css?inline'
import styles from './noticeCardStudies.css?inline'
import { NOTICE_CATALOG, NOTICE_GROUPS, type NoticeEntry, type NoticeOrigin } from './noticeCardCatalog'

const ORIGIN_ORDER: NoticeOrigin[] = ['registered', 'event', 'fixed']
const ORIGIN_LABEL: Record<NoticeOrigin, string> = {
  registered: 'Shown while the condition holds',
  event: 'One-off, stays until dismissed',
  fixed: 'Fixed card',
}
const TONE_ORDER: NoticeCardTone[] = ['error', 'warning', 'info', 'success']
const TONE_LABEL: Record<NoticeCardTone, string> = { error: 'Error', warning: 'Warning', info: 'Info', success: 'Success' }

const noop = () => undefined

const tone = (chip: string) => (chip.startsWith('*') ? 'primary' : 'default') as 'primary' | 'default'
const label = (chip: string) => chip.replace(/^\*/, '')
/** A plain function, not a component: the producers write `<IconChipButton>` straight into the card's children, which is what the card lifts into its right column. */
const chipButton = (chip: string, className?: string) => <IconChipButton key={chip} tone={tone(chip)} className={className} onClick={noop}>{label(chip)}</IconChipButton>

/** The body children laid out the way the producing component writes them. */
function renderBody(entry: NoticeEntry) {
  const chips = entry.chips ?? []
  const lines = [entry.body, ...(entry.more ?? [])]
  const inline = chips.map(chip => <Fragment key={chip}>{!entry.tight && ' '}{chipButton(chip)}</Fragment>)
  switch (entry.layout) {
    case 'conflict': // MediaUploadModal: <p>…</p><div className="mum-conflict-actions">…</div>
      return <><p>{entry.body}</p><div className="mum-conflict-actions">{chips.map(chip => chipButton(chip))}</div></>
    case 'importActions': // AiLyricExtractor: text, then <div className="lmv-import-actions">
      return <>{entry.body}<div className="lmv-import-actions">{chips.map(chip => chipButton(chip))}</div></>
    case 'actionRow': // HeadlinerWorkspace: <div>text</div><div className="rv-ctrl-action-row">
      return <><div>{entry.body}</div><div className="rv-ctrl-action-row">{chips.map(chip => chipButton(chip))}</div></>
    case 'overrideFlag': // CanvasOverrideStatus
      return <div className="rv-canvas-override-flag__content"><span className="rv-canvas-override-flag__message">{entry.body}</span>{chips.map(chip => chipButton(chip, 'rv-canvas-override-flag__action'))}</div>
    case 'paragraphs':
      return <>{lines.map(line => <p key={line}>{line}</p>)}{inline}</>
    case 'rows':
      return <>{lines.map(line => <div key={line}>{line}</div>)}{inline}</>
    default:
      return <>{entry.body}{entry.more?.map(line => <p key={line}>{line}</p>)}{inline}</>
  }
}

/** The card exactly as the Notifications drawer draws it: production NoticeCard in the drawer's own card slot. */
function DrawerCard({ entry }: { entry: NoticeEntry }) {
  return (
    <div className="ll-notice-window">
      <aside className="vz-notifications-drawer ll-notice-drawer" aria-label="Notifications">
        <header className="vz-notifications-header">
          <span>Notifications</span>
          <button type="button" className="vz-notifications-close" tabIndex={-1} aria-hidden="true"><AppIcon kind="close" size={12} /></button>
        </header>
        <div className="vz-notifications-list">
      <div className="vz-notifications-card">
        <NoticeCard
          tone={entry.tone}
          role={entry.tone === 'error' ? 'alert' : 'status'}
          title={entry.title}
          subject={entry.subject}
          onDismiss={entry.dismiss ? noop : undefined}
          dismissLabel={entry.dismiss}
          onOpen={entry.open ? noop : undefined}
          openLabel={entry.open}
          action={entry.action ? <IconChipButton tone={tone(entry.action)} icon={entry.actionIcon ? <AppIcon kind={entry.actionIcon} size={16} color="currentColor" /> : undefined} onClick={noop}>{label(entry.action)}</IconChipButton> : undefined}
          details={entry.details ? <NoticeDetailList groups={entry.details} /> : undefined}
        >
          {renderBody(entry)}
        </NoticeCard>
      </div>
        </div>
      </aside>
    </div>
  )
}

const count = (entries: readonly NoticeEntry[]) => <span className="ll-notice-count">{entries.length}</span>

/** One card with its file and short description above it. */
function NoticeCell({ entry }: { entry: NoticeEntry }) {
  return <article className="ll-notice-cell" data-notice-tone={entry.tone} data-notice-origin={entry.origin}>
    <p className="ll-notice-caption">
      <strong className="ll-notice-source">{entry.source}</strong>
      <span className="ll-notice-when">{entry.when}{entry.sample && <i className="is-sample">Sample text</i>}</span>
    </p>
    <DrawerCard entry={entry} />
  </article>
}

/**
 * Layout Lab → Notice Cards: every notice card the Notifications drawer can show, rendered with the production NoticeCard.
 * Page (parent group) → state (error, warning, info, success) → how it is shown. `defaultOpen` opens the parent groups.
 */
export function NoticeCardStudies({ defaultOpen = false }: { defaultOpen?: boolean }) {
  return <div className="ll-notice-studies">
    {/* canonicalControls.css comes last, as in the app, so `.dv-notice-body > * + *` outranks the wrapper rules on a tie. */}
    <style>{iconStyles + dualRailStyles + drawerStyles + styles + canonicalStyles}</style>
    <header className="ll-notice-heading">
      <h2>Notice Cards</h2>
      <p>{NOTICE_CATALOG.length} cards · every notice the Notifications drawer can show, one per distinct rendering · production NoticeCard at the drawer’s card width</p>
    </header>
    <p className="ll-notice-legend">
      Open a page to see its cards, grouped by state and then by how the card is shown. Above each card are the file and line that produce it and the condition that
      shows it. <b>Sample text</b> marks cards whose text contains a runtime value (an error message, a name, a count); a representative value stands in for it.
    </p>
    {NOTICE_GROUPS.map(group => {
      const entries = NOTICE_CATALOG.filter(entry => entry.group === group.id)
      return <DualRailCollapsible key={group.id} label={group.label} headerAccessory={count(entries)} title={group.page} defaultOpen={defaultOpen}>
        <p className="ll-notice-page">{group.page}</p>
        {TONE_ORDER.map(tone => {
          const byTone = entries.filter(entry => entry.tone === tone)
          if (!byTone.length) return null
          return <DualRailCollapsible key={tone} label={TONE_LABEL[tone]} headerAccessory={count(byTone)}>
            {ORIGIN_ORDER.map(origin => {
              const byOrigin = byTone.filter(entry => entry.origin === origin)
              if (!byOrigin.length) return null
              return <DualRailCollapsible key={origin} label={ORIGIN_LABEL[origin]} headerAccessory={count(byOrigin)}>
                <div className="ll-notice-grid">
                  {byOrigin.map((entry, index) => <NoticeCell key={`${entry.source}-${index}`} entry={entry} />)}
                </div>
              </DualRailCollapsible>
            })}
          </DualRailCollapsible>
        })}
      </DualRailCollapsible>
    })}
  </div>
}

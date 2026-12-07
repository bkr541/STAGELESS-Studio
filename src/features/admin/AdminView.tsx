import { Fragment, useState } from 'react'
import { AdminHeaderActionsContext } from './AdminHeaderActions'
import { AppIcon, type AppIconKind } from '../../components/shared/icons/AppIcon'
import { ApplicationHeaderControls } from '../../components/vyzualz/layout/ApplicationWorkspaceFrame'
import { HeaderControlGroup } from '../../components/vyzualz/layout/HeaderControlGroup'
import { VyzualzHeaderActions } from '../../components/vyzualz/shared/VyzualzHeaderActions'
import { WorkspaceSurface } from '../../components/vyzualz/layout/FloatingWorkspace'
import { useAdminAccess } from '../../lib/adminAccess'
import { MessagesTab } from './messages/MessagesTab'
import { PresetsTab } from './presets/PresetsTab'
import { UsersTab } from './users/UsersTab'
import '../../styles/reactView.css'
import './admin.css'

type AdminSection = 'users' | 'scenes' | 'packs' | 'traits' | 'messages'
interface NavItem { id: AdminSection; label: string; icon: AppIconKind; sub?: boolean }
const NAVIGATION: readonly { group: string; items: readonly NavItem[] }[] = [
  { group: 'Workspace', items: [{ id: 'users', label: 'User Accounts', icon: 'user' }] },
  { group: 'Scene Catalog', items: [{ id: 'scenes', label: 'Scenes', icon: 'image' }, { id: 'packs', label: 'Packs', icon: 'layers', sub: true }, { id: 'traits', label: 'Traits', icon: 'tag', sub: true }] },
  { group: 'Communications', items: [{ id: 'messages', label: 'Message Center', icon: 'mail' }] },
]

/**
 * The Admin Console. It checks admin access itself (the sidebar button and the navigation also do), so a stale or forced navigation to it shows nothing to
 * anyone who is not an admin; the database enforces the same rule on every read and write.
 */
export function AdminView({ onBackToStudio }: { onBackToStudio?: () => void }) {
  const isAdmin = useAdminAccess()
  const [section, setSection] = useState<AdminSection>('users')
  // The page header's own toolbar: the open page puts its actions here (Scenes: Save, Publish, Reset, Discard).
  const [actionsHost, setActionsHost] = useState<HTMLElement | null>(null)
  return (
    <main className="vz-main admin-view" data-testid="admin-view" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: 1 }}>
      {isAdmin && <ApplicationHeaderControls fallbackWhenUnavailable>
        <header className="vz-header" aria-label="Admin Console header">
          <HeaderControlGroup label="Admin Console controls"><span ref={setActionsHost} className="adm-header-actions" /></HeaderControlGroup>
          <VyzualzHeaderActions page="admin" />
        </header>
      </ApplicationHeaderControls>}
      <AdminHeaderActionsContext.Provider value={actionsHost}>
        <div className="admin-view-canvas">
          {isAdmin && (
            <>
              <WorkspaceSurface className="adm-nav-surface">
                <nav className="vsm-nav adm-nav" aria-label="Admin Console sections">
                  <p className="adm-brand" aria-hidden="true">S / Admin</p>
                  {NAVIGATION.map(({ group, items }) => (
                    <Fragment key={group}>
                      <p className="adm-nav-group">{group}</p>
                      {items.map(item => (
                        <button key={item.id} type="button" data-section={item.id} aria-label={item.label} title={item.label} aria-current={section === item.id ? 'page' : undefined}
                          className={`vsm-nav-item adm-nav-item${item.sub ? ' adm-nav-item--sub' : ''}${section === item.id ? ' vsm-nav-item--active' : ''}`} onClick={() => setSection(item.id)}>
                          <AppIcon kind={item.icon} size={14} color="currentColor" aria-hidden="true" />
                          <span className="vsm-nav-label">{item.label}</span>
                        </button>
                      ))}
                    </Fragment>
                  ))}
                  {onBackToStudio && (
                    <div className="vsm-nav-footer">
                      <button type="button" className="vsm-nav-item adm-nav-item" aria-label="Back to Studio" title="Back to Studio" onClick={onBackToStudio}>
                        <AppIcon kind="left" size={14} color="currentColor" aria-hidden="true" />
                        <span className="vsm-nav-label">Back to Studio</span>
                      </button>
                    </div>
                  )}
                </nav>
              </WorkspaceSurface>
              <div className="adm-body">
                {section === 'users' && <WorkspaceSurface className="adm-surface"><UsersTab /></WorkspaceSurface>}
                {(section === 'scenes' || section === 'packs' || section === 'traits') && <PresetsTab section={section} />}
                {section === 'messages' && <WorkspaceSurface className="adm-surface"><MessagesTab /></WorkspaceSurface>}
              </div>
            </>
          )}
        </div>
      </AdminHeaderActionsContext.Provider>
    </main>
  )
}

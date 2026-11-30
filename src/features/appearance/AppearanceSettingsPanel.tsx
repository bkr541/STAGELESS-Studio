import { AppIcon } from '../../components/shared/icons/AppIcon'
import { SettingsActionRow } from '../../components/vyzualz/settings/SettingsActionRow'
import { useAppearanceStore } from './appearanceStore'
import type { AppearanceTheme } from './appearanceTypes'

interface ThemeOption {
  id: AppearanceTheme
  label: string
  description: string
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'dark',
    label: 'Dark',
    description: 'The current STAGELESS cyan and emerald interface.',
  },
  {
    id: 'light',
    label: 'Light',
    description: 'A cool studio-light palette with crisp neutral surfaces.',
  },
  {
    id: 'cdj',
    label: 'CDJ',
    description: 'Equipment-style charcoal layers with Pioneer-inspired blue controls.',
  },
]

export function AppearanceSettingsPanel() {
  const { theme, loading, syncing, error, currentUserId, setTheme, retrySync } = useAppearanceStore()
  return (
    <AppearanceSettingsView
      theme={theme}
      loading={loading}
      syncing={syncing}
      error={error}
      currentUserId={currentUserId}
      onSetTheme={setTheme}
      onRetrySync={retrySync}
    />
  )
}

/** System Settings → Appearance: the theme chooser and its sync status. Layout Lab can mount it with placeholder state. */
export function AppearanceSettingsView({ theme, loading, syncing, error, currentUserId, onSetTheme, onRetrySync }: {
  theme: AppearanceTheme
  loading: boolean
  syncing: boolean
  error: string | null
  currentUserId: string | null
  onSetTheme: (theme: AppearanceTheme) => void | Promise<void>
  onRetrySync: () => void | Promise<void>
}) {
  const status = loading
    ? 'Loading your saved appearance…'
    : syncing
      ? 'Saved locally. Syncing to Supabase…'
      : error
        ? 'Saved locally. Cloud sync needs attention.'
        : currentUserId
          ? 'Saved locally and synced to Supabase.'
          : 'Saved locally on this device.'

  // The content of System Settings → Appearance (a standard parent group supplies the heading).
  return (
    <>
      <div className="vsm-theme-grid" role="radiogroup" aria-label="Application theme">
        {THEME_OPTIONS.map(option => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={theme === option.id}
            className={`vsm-theme-card vsm-theme-card--${option.id}${theme === option.id ? ' is-selected' : ''}`}
            onClick={() => void onSetTheme(option.id)}
          >
            <span className="vsm-theme-preview" aria-hidden="true">
              <span className="vsm-theme-preview-sidebar" />
              <span className="vsm-theme-preview-panel">
                <span className="vsm-theme-preview-control" />
                <span className="vsm-theme-preview-control vsm-theme-preview-control--active" />
              </span>
            </span>
            <span className="vsm-theme-copy">
              <strong>{option.label}</strong>
              <span>{option.description}</span>
            </span>
            <span className="vsm-theme-radio" aria-hidden="true" />
          </button>
        ))}
      </div>
      {error
        ? <SettingsActionRow label="Retry Cloud Sync" icon={<AppIcon kind="sync" size={16} />} onClick={() => void onRetrySync()} description={status} descriptionRole="status" />
        : <span className="rv-ctrl-description" role="status" aria-live="polite">{status}</span>}
    </>
  )
}

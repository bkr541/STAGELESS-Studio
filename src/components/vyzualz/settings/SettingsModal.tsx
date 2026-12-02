import { useDeveloperAccess } from '../../../lib/developerAccess'
import { AppIcon, type AppIconKind } from '../../shared/icons/AppIcon'
import { Collapsible, SelectRow, ToggleRow, type SelectOption } from '../react/ReactControlRows'
import { SettingsActionRow } from './SettingsActionRow'
import '../../../styles/reactView.css'
import { PRESET_TRANSITION_CHOICES, PRESET_TRANSITION_DESCRIPTIONS, PRESET_TRANSITION_LABELS, isPresetTransitionChoice, type PresetTransitionChoice } from '../../../lib/presetTransitions'
import { DreamVizTextInput } from '../react/controls/DreamVizTextInput'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useVisualStore } from '../../../stores/visualStore'
import { supabase, supabaseConfigured } from '../../../lib/supabase'
import { getProfile, updateProfile, uploadAvatar } from '../../../lib/profileDb'
import type { Profile } from '../../../types/database'
import { BrandKitSettingsPanel } from '../../../features/personalization/components/BrandKitSettingsPanel'
import { AppearanceSettingsPanel } from '../../../features/appearance/AppearanceSettingsPanel'
import { getRecentLogEntries } from '../../../lib/logger'
import { DeveloperPanel } from './developer/DeveloperPanel'
import { StagelessLinkSettingsPanel } from './StagelessLinkSettingsPanel'
import { BetaSupportPanel } from './BetaSupportPanel'
import { sanitizeDiagnosticText } from '../../../features/beta/issueReport'
import { buildLabel } from '../../../lib/buildInfo'

// ── AccountPanel ──────────────────────────────────────────────────────────────

function AccountPanel() {
  const [profile,      setProfile]      = useState<Profile | null>(null)
  const [userId,       setUserId]       = useState<string | null>(null)
  const [email,        setEmail]        = useState('')
  const [displayName,  setDisplayName]  = useState('')
  const [artistName,   setArtistName]   = useState('')
  const [avatarUrl,    setAvatarUrl]    = useState<string | null>(null)
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)
  const [uploading,    setUploading]    = useState(false)
  const [saveMsg,      setSaveMsg]      = useState<{ text: string; ok: boolean } | null>(null)
  const saveMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showMsg = useCallback((text: string, ok: boolean) => {
    if (saveMsgTimer.current) clearTimeout(saveMsgTimer.current)
    setSaveMsg({ text, ok })
    saveMsgTimer.current = setTimeout(() => setSaveMsg(null), 3000)
  }, [])

  useEffect(() => {
    return () => { if (saveMsgTimer.current) clearTimeout(saveMsgTimer.current) }
  }, [])

  useEffect(() => {
    let alive = true
    async function load() {
      setLoading(true)
      if (!supabaseConfigured) { setLoading(false); return }
      const { data } = await supabase.auth.getUser()
      const user = data?.user
      if (!user || !alive) { setLoading(false); return }
      setUserId(user.id)
      setEmail(user.email ?? '')
      const { profile: p } = await getProfile(user.id)
      if (!alive) return
      if (p) {
        setProfile(p)
        setDisplayName(p.display_name ?? '')
        setArtistName(p.artist_name ?? '')
        setAvatarUrl(p.avatar_url ?? null)
      }
      setLoading(false)
    }
    load()
    return () => { alive = false }
  }, [])

  async function handleSave() {
    if (!userId) return
    setSaving(true)
    const { error } = await updateProfile(userId, {
      display_name: displayName.trim() || null,
      artist_name:  artistName.trim()  || null,
    })
    setSaving(false)
    if (error) {
      showMsg('Failed to save changes', false)
    } else {
      showMsg('Profile saved', true)
    }
  }

  async function handleAvatarFile(file: File) {
    if (!userId) return
    setUploading(true)
    const { avatarUrl: newUrl, error } = await uploadAvatar(userId, file)
    setUploading(false)
    if (error || !newUrl) {
      showMsg('Avatar upload failed', false)
    } else {
      setAvatarUrl(newUrl)
      showMsg('Avatar updated', true)
    }
  }

  if (!supabaseConfigured) return <AccountPanelView state="offline" />
  if (loading) return <AccountPanelView state="loading" />

  return (
    <AccountPanelView
      state="ready"
      email={email}
      displayName={displayName}
      artistName={artistName}
      avatarUrl={avatarUrl}
      uploading={uploading}
      saving={saving}
      canSave={!!userId}
      saveMsg={saveMsg}
      onDisplayNameChange={setDisplayName}
      onArtistNameChange={setArtistName}
      onSave={handleSave}
      onAvatarFile={handleAvatarFile}
    />
  )
}

/** The Account tab's markup. Layout Lab mounts it with placeholder values instead of a signed-in profile. */
export function AccountPanelView(props: {
  state: 'offline' | 'loading' | 'ready'
  email?: string
  displayName?: string
  artistName?: string
  avatarUrl?: string | null
  uploading?: boolean
  saving?: boolean
  canSave?: boolean
  saveMsg?: { text: string; ok: boolean } | null
  onDisplayNameChange?: (value: string) => void
  onArtistNameChange?: (value: string) => void
  onSave?: () => void
  onAvatarFile?: (file: File) => void
}) {
  const {
    state, email = '', displayName = '', artistName = '', avatarUrl = null, uploading = false, saving = false,
    canSave = false, saveMsg = null, onDisplayNameChange, onArtistNameChange, onSave, onAvatarFile,
  } = props
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    onAvatarFile?.(file)
  }

  if (state === 'offline') {
    return (
      <div className="vsm-acct-offline">
        <AppIcon kind="warning" size="20" />
        Cloud sync is not configured. Profile settings require Supabase.
      </div>
    )
  }

  if (state === 'loading') {
    return <div className="vsm-acct-loading">Loading profile…</div>
  }

  const initials = (displayName || email || '?').slice(0, 2).toUpperCase()

  return (
    <div className="vsm-acct">
      {/* ── Avatar row ─────────────────────────────────── */}
      <div className="vsm-acct-avatar-row">
        <div className="vsm-acct-avatar-wrap">
          {avatarUrl
            ? <img src={avatarUrl} alt="Profile avatar" className="vsm-acct-avatar-img" />
            : <div className="vsm-acct-avatar-initials">{initials}</div>
          }
          {uploading && <div className="vsm-acct-avatar-uploading" aria-label="Uploading" />}
          <button
            className="vsm-acct-avatar-upload-btn"
            title="Upload new profile photo"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload profile photo"
          >
            <AppIcon kind="upload" size="12" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
        <div className="vsm-acct-avatar-hint">
          Click the upload icon to change your profile photo.<br />
          JPG, PNG, WebP, GIF — max 5 MB.
        </div>
      </div>

      {/* ── Fields ─────────────────────────────────────── */}
      <div className="vsm-acct-fields">
        <div className="vsm-acct-field">
          <label className="vsm-acct-label">Email</label>
          <DreamVizTextInput
            className="vsm-acct-input vsm-acct-input--readonly"
            type="email"
            value={email}
            readOnly
            tabIndex={-1}
          />
        </div>

        <div className="vsm-acct-field">
          <label className="vsm-acct-label" htmlFor="vsm-display-name">Display Name</label>
          <DreamVizTextInput
            id="vsm-display-name"
            className="vsm-acct-input"
            type="text"
            placeholder="Your name"
            value={displayName}
            maxLength={80}
            onChange={e => onDisplayNameChange?.(e.target.value)}
          />
        </div>

        <div className="vsm-acct-field">
          <label className="vsm-acct-label" htmlFor="vsm-artist-name">Artist Name</label>
          <DreamVizTextInput
            id="vsm-artist-name"
            className="vsm-acct-input"
            type="text"
            placeholder="Stage name or alias"
            value={artistName}
            maxLength={80}
            onChange={e => onArtistNameChange?.(e.target.value)}
          />
        </div>
      </div>

      {/* ── Footer ─────────────────────────────────────── */}
      <div className="vsm-acct-footer">
        {saveMsg && (
          <span className={`vsm-acct-save-msg${saveMsg.ok ? ' vsm-acct-save-msg--ok' : ' vsm-acct-save-msg--err'}`}>
            {saveMsg.text}
          </span>
        )}
        <button
          className="vsm-acct-save-btn"
          disabled={saving || !canSave}
          onClick={onSave}
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}

// ── Shortcuts ─────────────────────────────────────────────────────────────────

const SHORTCUTS = [
  { key: '1–5', desc: 'Switch Preset' },
  { key: 'F',   desc: 'Fullscreen' },
  { key: 'G',   desc: 'Glitch Punch' },
  { key: 'B',   desc: 'Bass Pulse' },
  { key: 'SPC', desc: 'Beat Flash' },
  { key: 'V',   desc: 'Next Media' },
]

function ShortcutPanel() {
  return (
    <div className="vz-shortcuts-section vz-shortcuts-section--settings">
      <div className="vz-shortcut-grid">
        {SHORTCUTS.map(s => (
          <div key={s.key} className="vz-shortcut-card">
            <span className="vz-shortcut-key">{s.key}</span>
            <span className="vz-shortcut-desc">{s.desc}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const QUALITY_LEVELS = ['Low', 'Medium', 'High'] as const

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function buildDiagnosticsReport(): string {
  const entries = getRecentLogEntries()
  const lines = [
    `STAGELESS diagnostics — ${new Date().toISOString()}`,
    `Build: ${buildLabel()}`,
    `Platform: ${window.drmvyzNative?.runtime?.platform ?? 'unknown'} (electron: ${window.drmvyzNative?.runtime?.isElectron ? 'yes' : 'no'})`,
    `User agent: ${navigator.userAgent}`,
    '',
    `Recent log entries (${entries.length}):`,
    ...entries.map(entry => {
      const time = new Date(entry.timestamp).toISOString()
      const context = entry.context !== undefined ? ` ${safeStringify(entry.context)}` : ''
      // Links, file paths, tokens and email addresses are removed before anything is copied.
      return sanitizeDiagnosticText(`${time} [${entry.level.toUpperCase()}] [${entry.category}] ${entry.message}${context}`)
    }),
  ]
  return lines.join('\n')
}

function SystemSettingsPanel() {
  const {
    quality, setQuality, bpmSync, toggleBpmSync, bpm,
    resetEffects, resetModulationRoutes,
    autoQualityEnabled, autoQualityMin, autoQualityMax, autoQualityReason,
    setAutoQualityEnabled, setAutoQualityMin, setAutoQualityMax,
    autoPerformanceDefault, setAutoPerformanceDefault,
    arrangementChoreographyEnabled, setArrangementChoreographyEnabled,
    transitionsEnabled, setTransitionsEnabled, transitionStyle, setTransitionStyle,
    textInputPauseEnabled, setTextInputPauseEnabled, textTransitionsEnabled, setTextTransitionsEnabled,
  } = useVisualStore()
  const [diagnosticsStatus, setDiagnosticsStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const diagnosticsStatusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (diagnosticsStatusTimer.current) clearTimeout(diagnosticsStatusTimer.current)
  }, [])

  const handleCopyDiagnostics = useCallback(() => {
    const write = navigator.clipboard?.writeText(buildDiagnosticsReport())
    if (!write) { setDiagnosticsStatus('error'); return }
    void write
      .then(() => setDiagnosticsStatus('copied'))
      .catch(() => setDiagnosticsStatus('error'))
      .finally(() => {
        if (diagnosticsStatusTimer.current) clearTimeout(diagnosticsStatusTimer.current)
        diagnosticsStatusTimer.current = setTimeout(() => setDiagnosticsStatus('idle'), 2000)
      })
  }, [])

  return (
    <SystemSettingsView
      appearance={<AppearanceSettingsPanel />}
      quality={quality}
      onQualityChange={setQuality}
      autoQualityEnabled={autoQualityEnabled}
      autoQualityMin={autoQualityMin}
      autoQualityMax={autoQualityMax}
      autoQualityReason={autoQualityReason}
      onAutoQualityEnabledChange={setAutoQualityEnabled}
      onAutoQualityMinChange={setAutoQualityMin}
      onAutoQualityMaxChange={setAutoQualityMax}
      autoPerformanceDefault={autoPerformanceDefault}
      onAutoPerformanceDefaultChange={setAutoPerformanceDefault}
      arrangementChoreographyEnabled={arrangementChoreographyEnabled}
      onArrangementChoreographyEnabledChange={setArrangementChoreographyEnabled}
      bpmSync={bpmSync}
      onToggleBpmSync={toggleBpmSync}
      bpm={bpm}
      transitionsEnabled={transitionsEnabled}
      onTransitionsEnabledChange={setTransitionsEnabled}
      transitionStyle={transitionStyle}
      onTransitionStyleChange={setTransitionStyle}
      textInputPauseEnabled={textInputPauseEnabled}
      onTextInputPauseEnabledChange={setTextInputPauseEnabled}
      textTransitionsEnabled={textTransitionsEnabled}
      onTextTransitionsEnabledChange={setTextTransitionsEnabled}
      onResetEffects={resetEffects}
      onResetModulation={resetModulationRoutes}
      diagnosticsStatus={diagnosticsStatus}
      onCopyDiagnostics={handleCopyDiagnostics}
    />
  )
}

type QualityLevel = typeof QUALITY_LEVELS[number]

const QUALITY_OPTIONS: SelectOption[] = QUALITY_LEVELS.map(level => ({ value: level, label: level }))
const isQualityLevel = (value: string): value is QualityLevel => (QUALITY_LEVELS as readonly string[]).includes(value)

const TRANSITION_OPTIONS: SelectOption[] = PRESET_TRANSITION_CHOICES.map(choice => ({
  value: choice,
  label: PRESET_TRANSITION_LABELS[choice],
  description: PRESET_TRANSITION_DESCRIPTIONS[choice],
}))

/**
 * The System Settings tab: the same parent groups, rows, toggles and dropdowns as React's left and right windows
 * (Collapsible, ToggleRow, SelectRow), with settings grouped by area. Toggles and icon-only actions sit on the right
 * of their rows. Layout Lab can mount it with placeholder values instead of the visual store.
 */
export function SystemSettingsView({
  appearance,
  quality, onQualityChange, autoQualityEnabled, autoQualityMin, autoQualityMax, autoQualityReason,
  onAutoQualityEnabledChange, onAutoQualityMinChange, onAutoQualityMaxChange, autoPerformanceDefault, onAutoPerformanceDefaultChange, bpmSync, onToggleBpmSync, bpm,
  transitionsEnabled, onTransitionsEnabledChange, transitionStyle, onTransitionStyleChange,
  textInputPauseEnabled, onTextInputPauseEnabledChange, textTransitionsEnabled, onTextTransitionsEnabledChange,
  arrangementChoreographyEnabled, onArrangementChoreographyEnabledChange,
  onResetEffects, onResetModulation, diagnosticsStatus, onCopyDiagnostics,
}: {
  /** The Appearance group's content (the theme chooser). */
  appearance?: React.ReactNode
  quality: QualityLevel
  onQualityChange: (quality: QualityLevel) => void
  autoQualityEnabled: boolean
  autoQualityMin: QualityLevel
  autoQualityMax: QualityLevel
  autoQualityReason?: string | null
  onAutoQualityEnabledChange: (enabled: boolean) => void
  onAutoQualityMinChange: (quality: QualityLevel) => void
  onAutoQualityMaxChange: (quality: QualityLevel) => void
  autoPerformanceDefault: boolean
  onAutoPerformanceDefaultChange: (enabled: boolean) => void
  arrangementChoreographyEnabled: boolean
  onArrangementChoreographyEnabledChange: (enabled: boolean) => void
  bpmSync: boolean
  onToggleBpmSync: () => void
  bpm: number
  transitionsEnabled: boolean
  onTransitionsEnabledChange: (enabled: boolean) => void
  transitionStyle: PresetTransitionChoice
  onTransitionStyleChange: (style: PresetTransitionChoice) => void
  textInputPauseEnabled: boolean
  onTextInputPauseEnabledChange: (enabled: boolean) => void
  textTransitionsEnabled: boolean
  onTextTransitionsEnabledChange: (enabled: boolean) => void
  onResetEffects: () => void
  onResetModulation: () => void
  diagnosticsStatus: 'idle' | 'copied' | 'error'
  onCopyDiagnostics: () => void
}) {
  const autoQualityDescription = autoQualityEnabled
    ? `Adjusting within the bounds below. Current: ${quality}${autoQualityReason ? ` · ${autoQualityReason}` : ''}`
    : 'Let STAGELESS adjust quality within set bounds.'
  return (
    <div className="vsm-system-settings">
      {appearance != null && (
        <Collapsible label="Appearance">{appearance}</Collapsible>
      )}

      <Collapsible label="Rendering">
        <SelectRow
          label="Canvas Quality"
          value={quality}
          options={QUALITY_OPTIONS}
          onChange={value => { if (isQualityLevel(value)) onQualityChange(value) }}
          description="Base renderer quality for the visual canvas."
        />
        <ToggleRow label="Auto Quality" value={autoQualityEnabled} onChange={onAutoQualityEnabledChange} description={autoQualityDescription} />
        {autoQualityEnabled && (
          <>
            <SelectRow label="Minimum Quality" value={autoQualityMin} options={QUALITY_OPTIONS} onChange={value => { if (isQualityLevel(value)) onAutoQualityMinChange(value) }} description="Auto Quality never drops below this level." />
            <SelectRow label="Maximum Quality" value={autoQualityMax} options={QUALITY_OPTIONS} onChange={value => { if (isQualityLevel(value)) onAutoQualityMaxChange(value) }} description="Auto Quality never rises above this level." />
          </>
        )}
      </Collapsible>

      <Collapsible label="Performance">
        <ToggleRow
          label="Auto Performance Default"
          value={autoPerformanceDefault}
          onChange={onAutoPerformanceDefaultChange}
          description={autoPerformanceDefault ? 'Default: On — Cinema 2.0 presets start with Auto Performance on.' : 'Default: Off — Cinema 2.0 presets start with Auto Performance off.'}
        />
        <ToggleRow
          label="Arrangement Choreography"
          value={arrangementChoreographyEnabled}
          onChange={onArrangementChoreographyEnabledChange}
          description="Adds track arrangement, recurring motifs, musical rests and progression to Auto Performance. Each preset keeps its visual identity and manual settings."
        />
        <ToggleRow
          label="BPM Sync"
          value={bpmSync}
          onChange={() => onToggleBpmSync()}
          description={bpmSync ? `Locked to ${bpm} BPM.` : 'Free-running beat phase.'}
        />
      </Collapsible>

      <Collapsible label="Transitions">
        <ToggleRow
          label="Transitions in React"
          value={transitionsEnabled}
          onChange={onTransitionsEnabledChange}
          description="Blend between presets and engines instead of cutting."
        />
        {transitionsEnabled && (
          <SelectRow
            label="Transition Style"
            ariaLabel="Transition style"
            value={transitionStyle}
            options={TRANSITION_OPTIONS}
            showOptionDescriptions
            description="How one preset or engine blends into the next. Random never repeats a style back to back."
            onChange={value => { if (isPresetTransitionChoice(value)) onTransitionStyleChange(value) }}
          />
        )}
        <ToggleRow label="Pause Before Updating Text" value={textInputPauseEnabled} onChange={onTextInputPauseEnabledChange} description="Cinema 2.0 text updates once typing stops for a second or Enter is pressed, instead of on every keystroke." />
        <ToggleRow label="Animate Text Changes" value={textTransitionsEnabled} onChange={onTextTransitionsEnabledChange} description="Cinema 2.0 presets play their own transition when the words on screen change." />
      </Collapsible>

      <Collapsible label="Reset &amp; Diagnostics">
        <SettingsActionRow label="Reset Effects" icon={<AppIcon kind="undo" size={16} />} onClick={onResetEffects} description="Set all effect sliders back to their defaults." />
        <SettingsActionRow label="Reset Modulation" icon={<AppIcon kind="undo" size={16} />} onClick={onResetModulation} description="Restore the default audio modulation routing." />
        <SettingsActionRow
          label="Copy Diagnostics"
          icon={<AppIcon kind="copy" size={16} />}
          onClick={onCopyDiagnostics}
          description={diagnosticsStatus === 'copied' ? 'Copied to clipboard.'
            : diagnosticsStatus === 'error' ? 'Could not copy — clipboard unavailable.'
              : 'Copy recent app activity to share when reporting an issue.'}
          descriptionRole="status"
        />
      </Collapsible>

      <Collapsible label="Keyboard Shortcuts">
        <ShortcutPanel />
      </Collapsible>
    </div>
  )
}

export type SettingsTab = 'account' | 'brand' | 'system' | 'stageless-link' | 'beta' | 'developer'

export const SETTINGS_TABS: Array<{ id: SettingsTab; label: string; icon: AppIconKind }> = [
  { id: 'account', label: 'Account', icon: 'user' },
  { id: 'brand', label: 'Brand Kit', icon: 'image' },
  { id: 'system', label: 'System Settings', icon: 'settings' },
  { id: 'stageless-link', label: 'STAGELESS Link', icon: 'stagelessLink' },
  { id: 'beta', label: 'Beta & Support', icon: 'mail' },
  { id: 'developer', label: 'Developer', icon: 'cpu' },
]

/** The pop-up's surface: header, section navigation and content pane around whichever panel is active. Layout Lab renders it inline. */
export function SettingsModalFrame({
  tab, onTabChange, onClose, onSignOut, children, modalRef, dialog = true, idPrefix = 'vsm', className, style, developerAccess = true,
}: {
  developerAccess?: boolean
  tab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  onClose: () => void
  onSignOut: () => void
  children: React.ReactNode
  modalRef?: React.Ref<HTMLDivElement>
  /** A real modal dialog (focus trap, aria-modal) or an inline copy of its surface. */
  dialog?: boolean
  idPrefix?: string
  className?: string
  style?: React.CSSProperties
}) {
  const tabs = SETTINGS_TABS.filter(item => item.id !== 'developer' || developerAccess)
  return (
    <div
      ref={modalRef}
      className={`vsm-modal${className ? ` ${className}` : ''}`}
      style={style}
      role={dialog ? 'dialog' : 'group'}
      aria-modal={dialog ? true : undefined}
      aria-labelledby={`${idPrefix}-title`}
      tabIndex={-1}
      onMouseDown={event => event.stopPropagation()}
    >
        <div className="vsm-header">
          <div id={`${idPrefix}-title`} className="vsm-title">SETTINGS</div>
          <button type="button" className="vsm-close" onClick={onClose} aria-label="Close settings"><AppIcon kind="close" size={14} /></button>
        </div>
        <div className="vsm-body">
          <nav className="vsm-nav" role="tablist" aria-label="Settings sections">
            {tabs.map(item => (
              <button
                key={item.id}
                id={`${idPrefix}-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-controls={`${idPrefix}-panel-${item.id}`}
                tabIndex={tab === item.id ? 0 : -1}
                className={`vsm-nav-item${tab === item.id ? ' vsm-nav-item--active' : ''}`}
                onClick={() => onTabChange(item.id)}
                onKeyDown={event => {
                  const index = tabs.findIndex(candidate => candidate.id === item.id)
                  const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1
                    : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1
                      : 0
                  if (!delta) return
                  event.preventDefault()
                  const next = tabs[(index + delta + tabs.length) % tabs.length]
                  onTabChange(next.id)
                  requestAnimationFrame(() => document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus())
                }}
              title={item.label}><AppIcon kind={item.icon} size={15} color="currentColor" /><span className="vsm-nav-label">{item.label}</span></button>
            ))}
            <div className="vsm-nav-footer">
              <button
                type="button"
                className="vsm-nav-item vsm-nav-signout"
                onClick={onSignOut}
              title="Sign Out"><AppIcon kind="power" size={15} color="currentColor" /><span className="vsm-nav-label">Sign Out</span></button>
            </div>
          </nav>
          <div
            id={`${idPrefix}-panel-${tab}`}
            className={`vsm-content${tab === 'developer' ? ' vsm-content--developer' : tab === 'brand' || tab === 'stageless-link' ? ' vsm-content--brand' : ''}`}
            role="tabpanel"
            aria-labelledby={`${idPrefix}-tab-${tab}`}
            tabIndex={0}
          >
            {children}
          </div>
        </div>
      </div>
  )
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const developerAccess = useDeveloperAccess()
  const [tab, setTab] = useState<SettingsTab>('account')
  useEffect(() => { if (!developerAccess && tab === 'developer') setTab('account') }, [developerAccess, tab])
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    modalRef.current?.focus()
    return () => previousFocusRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab' || !modalRef.current) return
      const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )).filter(element => !element.closest('[hidden]'))
      if (focusable.length === 0) {
        event.preventDefault()
        modalRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="vsm-backdrop" onMouseDown={onClose}>
      <SettingsModalFrame
        developerAccess={developerAccess}
        tab={tab}
        onTabChange={setTab}
        onClose={onClose}
        onSignOut={() => { onClose(); void supabase.auth.signOut() }}
        modalRef={modalRef}
      >
        {tab === 'account' && <AccountPanel />}
        {tab === 'brand' && <BrandKitSettingsPanel />}
        {tab === 'system' && <SystemSettingsPanel />}
        {tab === 'stageless-link' && <StagelessLinkSettingsPanel />}
        {tab === 'beta' && <BetaSupportPanel />}
        {tab === 'developer' && developerAccess && <DeveloperPanel />}
      </SettingsModalFrame>
    </div>
  )
}

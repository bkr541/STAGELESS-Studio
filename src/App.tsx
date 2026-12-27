import { lazy, Suspense, useState, useEffect, useRef } from 'react'
import { supabase, supabaseConfigured } from './lib/supabase'
import { clearVerifiedSession, isNetworkAuthError, offlineSessionUserId, recordVerifiedSession } from './lib/offlineSessionFallback'
import { clearLogRingBuffer } from './lib/logger'
import { clearPasswordRecoveryPending } from './lib/passwordRecoveryState'
import { decideAuthEvent, decideStartupSession } from './lib/authGateDecision'
import { getPersistenceLoadFailures, isAccountScopedPersistenceEnabled, retryPersistenceAccountLoad, switchPersistenceAccount } from './lib/accountScopedPersistence'
import { AnnouncementPopover } from './features/announcements/AnnouncementPopover'
import { AudioEngineProvider } from './context/AudioEngineContext'
import { AccountDataLoadFailedScreen, AuthPage, ResetPasswordCompletionScreen } from './components/auth/AuthPage'
import { VyzualzErrorBoundary } from './components/vyzualz/VyzualzErrorBoundary'
import { ActiveTrackLyricsBridge } from './features/lyrics/ActiveTrackLyricsBridge'
import { useBrandKitStore } from './features/personalization/brandKitStore'
import { applyBrandAppAccent, restoreStandardAppAccent } from './features/personalization/appAccentPersonalization'
import { productionOutputController } from './components/vyzualz/react/output/ProductionOutput'
import { startPixGridDeckCompilerRuntime } from './components/vyzualz/react/pixGrid/PixGridDeckCompilerRuntime'
import { useMediaStore } from './stores/mediaStore'
import { useCinema2TextLibraryStore } from './features/cinema2Text/cinema2TextStore'
import { useAppearanceStore } from './features/appearance/appearanceStore'
import { useSystemSettingsStore } from './features/systemSettings/systemSettingsStore'
import { useSectionColorSync } from './features/appearance/sectionColorSync'
import { useSceneThumbnailStore } from './features/sceneThumbnails/sceneThumbnailStore'
import './stores/mediaDeletionGuardBootstrap'
import { usePerformancePadSync } from './features/performancePads/usePerformancePadSync'
import { useAdminAccess } from './lib/adminAccess'
import { startPresetMetadataRefresh, usePresetMetadataStore } from './features/presetCatalog/presetMetadataStore'
import { startPresetAvailabilityGuard } from './features/presetCatalog/presetAvailabilityGuard'
import { resolveMobileApp } from './components/vyzualz/mobile/mobileDevice'
import { isMobileAppPreviewFrame } from './components/vyzualz/layout/mobileAppPreview'
import { BRAND_NAME } from './brand'

const VyzualzView = lazy(() =>
  import('./components/vyzualz/VyzualzView').then(module => ({ default: module.VyzualzView })),
)

const MobileApp = lazy(() =>
  import('./components/vyzualz/mobile/MobileApp').then(module => ({ default: module.MobileApp })),
)

type AuthGateState = 'checking' | 'configuration-required' | 'signed-out' | 'authenticated' | 'password-recovery'

export default function App() {
  const [authGate, setAuthGate] = useState<AuthGateState>(() =>
    supabaseConfigured ? 'checking' : 'configuration-required',
  )
  const activeBrandKit = useBrandKitStore(state => state.activeKit)
  // Chosen once per page load: phones get the dedicated mobile screens, everything else the full application. The Mobile App Preview frame is
  // a phone by definition, so a desktop can see the mobile screens.
  const [useMobileApp] = useState(() => isMobileAppPreviewFrame() || resolveMobileApp())
  const [userId, setUserId] = useState<string | null>(null)
  // The account whose own saved projects, shows, pads and presets are loaded. The studio opens only once it is the
  // signed-in account's, so nobody ever sees, or edits, the previous account's local work.
  const [loadedAccount, setLoadedAccount] = useState<string | null>(null)
  // The account whose saved work failed to load: the studio stays closed and nothing is written over that work until a retry succeeds.
  const [failedAccount, setFailedAccount] = useState<string | null>(null)
  // Set by the auth effect: finishes a password recovery once the new password is saved.
  const completeRecoveryRef = useRef<((userId: string) => void) | null>(null)
  const accountDataReady = !isAccountScopedPersistenceEnabled() || (userId !== null && loadedAccount === userId)
  usePerformancePadSync(authGate === 'authenticated' && accountDataReady ? userId : null)
  const studioOpen = authGate === 'authenticated' && accountDataReady
  useEffect(() => {
    if (!studioOpen || !userId) return
    let cancelled = false
    let stop: (() => void) | undefined
    void import('./components/vyzualz/cinema2/model/Cinema2LiveModelPreparationRuntime').then(({ startCinema2LiveModelPreparation }) => {
      if (!cancelled) stop = startCinema2LiveModelPreparation(userId)
    })
    return () => { cancelled = true; stop?.() }
  }, [studioOpen, userId])
  // Admins also see and use Designing and Draft presets; everyone else sees only released presets (presetAvailability.ts).
  const viewerIsAdmin = useAdminAccess()
  useEffect(() => { usePresetMetadataStore.getState().setViewerIsAdmin(viewerIsAdmin) }, [viewerIsAdmin])
  // While the studio is open: keep the admin's preset statuses and off switches current, and never let an unavailable preset stay active.
  useEffect(() => {
    if (!studioOpen) return
    const stopRefresh = startPresetMetadataRefresh()
    const stopGuard = startPresetAvailabilityGuard()
    return () => { stopRefresh(); stopGuard() }
  }, [studioOpen])

  useEffect(() => {
    applyBrandAppAccent(activeBrandKit)
    return () => restoreStandardAppAccent()
  }, [activeBrandKit])

  useEffect(() => {
    const handlePageExit = () => productionOutputController.shutdown('Application closing')
    const heartbeatTimer = window.setInterval(() => productionOutputController.heartbeat(), 500)
    window.addEventListener('beforeunload', handlePageExit)
    window.addEventListener('pagehide', handlePageExit)
    return () => {
      window.clearInterval(heartbeatTimer)
      window.removeEventListener('beforeunload', handlePageExit)
      window.removeEventListener('pagehide', handlePageExit)
      productionOutputController.shutdown('Application lifecycle disposed')
    }
  }, [])

  useEffect(() => {
    if (authGate !== 'authenticated') return
    return startPixGridDeckCompilerRuntime()
  }, [authGate])

  useEffect(() => {
    const retry = () => {
      void useCinema2TextLibraryStore.getState().sync()
      void useSectionColorSync.getState().sync()
    }
    window.addEventListener('online', retry)
    window.addEventListener('focus', retry)
    return () => {
      window.removeEventListener('online', retry)
      window.removeEventListener('focus', retry)
    }
  }, [])

  useEffect(() => {
    let activeUserId: string | null = null

    function activateUser(userId: string) {
      // The diagnostics log is per account: a report or copied diagnostics never carry another account's activity (audit SUPPORT-06).
      if (activeUserId !== userId) clearLogRingBuffer()
      activeUserId = userId
      setUserId(userId)
      setAuthGate('authenticated')
      void switchPersistenceAccount(userId).then(loaded => {
        if (activeUserId !== userId) return
        if (loaded) setLoadedAccount(userId)
        else if (getPersistenceLoadFailures().length) setFailedAccount(userId)
      })
      void useBrandKitStore.getState().initializeForUser(userId)
      void useAppearanceStore.getState().initializeForUser(userId)
      void useSystemSettingsStore.getState().initializeForUser(userId)
      void useSectionColorSync.getState().initializeForUser(userId)
      void useSceneThumbnailStore.getState().initializeForUser(userId)
      void useCinema2TextLibraryStore.getState().initializeForUser(userId)
    }

    function deactivateUser() {
      clearLogRingBuffer()
      activeUserId = null
      setUserId(null)
      setLoadedAccount(null)
      setFailedAccount(null)
      // Unloads the previous account's work from memory; nothing is saved while no account is signed in.
      void switchPersistenceAccount(null)
      setAuthGate('signed-out')
      useBrandKitStore.getState().clearForSignedOut()
      useAppearanceStore.getState().clearForSignedOut()
      useSystemSettingsStore.getState().clearForSignedOut()
      useSectionColorSync.getState().clearForSignedOut()
      useSceneThumbnailStore.getState().clearForSignedOut()
      useCinema2TextLibraryStore.getState().clearForSignedOut()
    }

    // Unconfigured environments get an explicit configuration gate. Authentication
    // is never bypassed, including local and packaged production builds.
    if (!supabaseConfigured) {
      useBrandKitStore.getState().clearForSignedOut()
      useAppearanceStore.getState().clearForSignedOut()
      useSystemSettingsStore.getState().clearForSignedOut()
      useSectionColorSync.getState().clearForSignedOut()
      useSceneThumbnailStore.getState().clearForSignedOut()
      useCinema2TextLibraryStore.getState().clearForSignedOut()
      useMediaStore.getState().clear()
      setAuthGate('configuration-required')
      return
    }

    // A recovery session opens only the Set New Password screen until the password is saved (audit AUTH-01; passwordRecoveryState.ts).
    function holdPasswordRecovery() {
      setAuthGate('password-recovery')
    }
    completeRecoveryRef.current = userId => {
      clearPasswordRecoveryPending()
      recordVerifiedSession(userId)
      activateUser(userId)
    }

    supabase.auth.getSession().then(({ data, error }) => {
      const userId = data.session?.user.id ?? null
      useMediaStore.getState().clear()
      const startup = decideStartupSession(userId)
      if (startup?.kind === 'password-recovery') { holdPasswordRecovery(); return }
      // getSession() may return the cached session without asking the server, so it is not a confirmation: only SIGNED_IN, TOKEN_REFRESHED and USER_UPDATED below record one.
      if (startup?.kind === 'activate') { activateUser(startup.userId); return }
      // A refresh that failed purely because the network is down still
      // leaves the cached refresh token in storage — fall back to it instead
      // of forcing a sign-out the user can't recover from while offline.
      if (isNetworkAuthError(error)) {
        // Only an account confirmed online on this computer within the grace period (offlineSessionFallback.ts).
        const cachedUserId = offlineSessionUserId()
        const offline = decideStartupSession(cachedUserId)
        if (offline?.kind === 'password-recovery') { holdPasswordRecovery(); return }
        if (offline?.kind === 'activate') { activateUser(offline.userId); return }
      }
      deactivateUser()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id ?? null
      // Recovery holds, sign-in confirmation and sign-out rules live in authGateDecision.ts.
      const decision = decideAuthEvent(event, userId)
      if (decision.kind === 'password-recovery') { holdPasswordRecovery(); return }

      if (activeUserId !== userId) {
        productionOutputController.handleAuthChange()
        useMediaStore.getState().clear()
      }
      if (decision.kind === 'activate') {
        // A session the server just issued or refreshed is a confirmed one; the INITIAL_SESSION event may be a cached copy.
        if (decision.confirmed) recordVerifiedSession(decision.userId)
        activateUser(decision.userId)
      } else {
        if (event === 'SIGNED_OUT') clearVerifiedSession()
        deactivateUser()
      }
    })

    return () => {
      completeRecoveryRef.current = null
      subscription.unsubscribe()
      productionOutputController.shutdown('Authentication lifecycle disposed')
    }
  }, [])

  // Still checking session — render blank to avoid flash
  if (authGate === 'checking') return <div className="auth-loading" role="status" aria-label="Checking authentication" />

  // Mid password-reset — collect the new password before rejoining the app. Only a successful save (or signing out) leaves this screen.
  if (authGate === 'password-recovery') return <ResetPasswordCompletionScreen onPasswordSaved={id => completeRecoveryRef.current?.(id)} />

  // Not authenticated — show auth gate
  if (authGate !== 'authenticated') {
    return <AuthPage onAuth={() => setAuthGate('authenticated')} />
  }

  // Signed in, but this account's saved work could not be read on this computer.
  if (failedAccount !== null && failedAccount === userId && !accountDataReady) {
    return <AccountDataLoadFailedScreen
      onRetry={async () => {
        const loaded = await retryPersistenceAccountLoad()
        if (loaded) { setFailedAccount(null); setLoadedAccount(failedAccount) }
      }}
      onSignOut={async () => {
        const { error } = await supabase.auth.signOut()
        if (error) await supabase.auth.signOut({ scope: 'local' })
      }}
    />
  }

  // Signed in, but this account's own saved work is still loading.
  if (!accountDataReady) return <div className="auth-loading" role="status" aria-label={`Loading ${BRAND_NAME}`} />

  // Authenticated — phones get the dedicated mobile screens
  if (useMobileApp) {
    return (
      <AudioEngineProvider>
        <VyzualzErrorBoundary section="MobileApp">
          <Suspense fallback={<div className="auth-loading" role="status" aria-label={`Loading ${BRAND_NAME}`} />}>
            <MobileApp />
          </Suspense>
        </VyzualzErrorBoundary>
      </AudioEngineProvider>
    )
  }

  // Authenticated — VYZUALZ is the sole view
  return (
    <AudioEngineProvider>
      <ActiveTrackLyricsBridge />
      <AnnouncementPopover />
      <VyzualzErrorBoundary section="VyzualzView">
        <Suspense fallback={<div className="auth-loading" role="status" aria-label={`Loading ${BRAND_NAME}`} />}>
          <VyzualzView activeView="vyzualz" onNavigate={() => {}} />
        </Suspense>
      </VyzualzErrorBoundary>
    </AudioEngineProvider>
  )
}

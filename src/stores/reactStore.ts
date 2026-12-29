import {normalizeCanvasInflateSettings} from '../components/vyzualz/react/renderers/inflate/InflateSettings'
import {normalizeCanvasMembraneSettings} from '../components/vyzualz/react/renderers/membrane/MembraneSettings'
import {normalizeCanvasInlaySettings} from '../components/vyzualz/react/renderers/inlay/InlaySettings'
import {normalizeCanvasStrataSettings} from '../components/vyzualz/react/renderers/strata/StrataSettings'
import {normalizeCanvasErodeSettings} from '../components/vyzualz/react/renderers/erode/ErodeSettings'
import {normalizeCanvasRiftSettings} from '../components/vyzualz/react/renderers/rift/RiftSettings'
import {normalizeCanvasContourSettings} from '../components/vyzualz/react/renderers/contour/ContourSettings'
import { normalizeCanvasSingularitySettings } from '../components/vyzualz/react/renderers/singularity/SingularitySettings'
import { migrateCinema2LegacyPoolSelection, reconcileCinema2PoolReferences } from '../components/vyzualz/cinema2/runtime/Cinema2WorkspacePersistence'
import { isNativePadDestination, activateNativePadDestination } from '../components/vyzualz/react/performancePadDestinations'
import { blockTextSceneNavigation, requestTextSceneNavigation } from '../features/cinema2Text/textSceneNavigation'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createSplitPersistStorage } from '../lib/splitPersistStorage'
import { isPersistenceAccount, registerAccountScopedStore, scopeStorageToAccount } from '../lib/accountScopedPersistence'
import { presetUsableOrReport } from '../features/presetCatalog/presetAvailabilityNotice'
import {
  deleteShowManagerCloudShow,
  listShowManagerCloudBundles,
  saveShowManagerCloudBundle,
  type ShowManagerCloudBundle,
} from '../lib/showManagerDb'
import { handleReactPersistenceStatus, useReactPersistenceStatusStore } from './reactPersistenceStatusStore'
import { createLegacyPortalCinematicConfig, normalizeCinematicWorldConfig } from '../components/vyzualz/react/CinematicWorldConfig'
import { resolveCinematicPresetBaseConfig, resolveCinematicPresetProvenance } from '../components/vyzualz/react/CinematicPresetProvenance'
import {
  DEFAULT_HEADLINER_SETTINGS,
  normalizeHeadlinerSettings,
  type HeadlinerSettings,
} from '../components/vyzualz/react/headliner/HeadlinerSettings'
import {
  DEFAULT_XY_SCOPE_SETTINGS,
  getXyScopePreset,
  normalizeXyScopeSettings,
  type XyScopeSettings,
} from '../components/vyzualz/react/xyScope/XyScopeSettings'
import {
  activateCinema2Workspace as activateCinema2WorkspaceDocument,
  archiveLegacyCinemaDocument,
  cinema2NativePresetRegistry,
  createEmptyCinema2WorkspaceDocument,
  normalizeCinema2WorkspaceDocument,
  storeCinema2WorkspacePresetState as storeCinema2WorkspacePresetDocumentState,
  type Cinema2WorkspaceActivationRequest,
  type Cinema2WorkspaceActivationResult,
  type Cinema2WorkspaceDocument,
  type Cinema2WorkspacePresetState,
} from '../components/vyzualz/cinema2'
import type { Cinema2JsonValue, Cinema2PresetId } from '../components/vyzualz/cinema2/contracts/Cinema2NativePresetManifest'
import type { CinematicWorldConfig } from '../components/vyzualz/react/CinematicWorldConfig'
import {
  getReactPerformanceAction,
  isReactPerformanceActionCompatible,
  REACT_VISUAL_PERFORMANCE_ACTIONS,
  type ReactPerformanceActionEvent,
  type ReactPerformanceActionTarget,
} from '../components/vyzualz/react/ReactPerformanceActions'
import {
  DEFAULT_REACT_PRESETS,
  DEFAULT_PERFORMANCE_PADS,
  DEFAULT_CANVAS_ENGINE_SETTINGS,
  DEFAULT_CANVAS_PRESET_ID,
  CANVAS_PRESET_SETTINGS_SCHEMA_VERSION,
  DEFAULT_CANVAS_PRESET_SETTINGS,
  DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
  DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS,
  CANVAS_PRESET_BY_ID,
  isCanvasLegacyEffectPresetId,
  DEFAULT_REACT_PRESET_RENDER_SETTINGS,
} from '../components/vyzualz/react/ReactTypes'
import type {
  ReactEngineId,
  ReactPreset,
  ReactPresetParams,
  ReactTrackSection,
  ReactPerformancePad,
  ReactPerformancePadTransition,
  ReactPresetControlValues,
  ReactPresetAutomationCue,
  ReactEngineDestination,
  CanvasEngineSettings,
  CanvasFitMode,
  CanvasMediaItem,
  CanvasFractureAnchorMode,
  CanvasFractureColorSourceMode,
  CanvasFractureEffectRole,
  CanvasFractureLumaMode,
  CanvasFractureMode,
  CanvasFractureManualAction,
  CanvasFracturePlacementMode,
  CanvasFractureQualityMode,
  CanvasFractureQuantizeInterval,
  CanvasFractureTransitionMode,
  CanvasLaserColorEffect,
  CanvasLaserImageEffect,
  CanvasPresetColorMode,
  CanvasParticleQuality,
  CanvasPresetId,
  CanvasPresetSettings,
  CanvasPresetOverrideState,
  CanvasSectionTriggerType,
  CanvasTriggerOn,
  CanvasVideoTimingSettings,
  OscillatorFontAsset,
} from '../components/vyzualz/react/ReactTypes'
import {
  cloneCanvasShowManagerShow,
  createCanvasShowManagerMediaElement,
  createCanvasShowManagerShow,
  duplicateCanvasShowManagerShow,
  getCanvasShowManagerSectionRanges,
  isCanvasShowManagerNameAvailable,
  normalizeCanvasShowManagerName,
  normalizeCanvasShowManagerShows,
  isCanvasShowManagerGeneratedDefaultTimeline,
  syncCanvasShowManagerSectionsToTrackMap,
  renameCanvasShowManagerShow,
  removeCanvasShowManagerMediaElement,
  updateCanvasShowManagerMediaElement,
  updateCanvasShowManagerSectionDuration,
  validateCanvasShowManagerShow,
  type CanvasShowManagerMediaElementMutationResult,
  type CanvasShowManagerMediaElementPatch,
  type CanvasShowManagerSectionDurationEdit,
  type CanvasShowManagerShow,
} from '../components/vyzualz/showManager/CanvasShowManagerDomain'
import {
  buildShowManagerCanonicalTrackMap,
  createLegacyAuthoredShowManagerTrackMap,
  createShowManagerShow as createSharedShowManagerShow,
  duplicateShowManagerShowRecord,
  isShowManagerShowNameAvailable,
  mergeLegacyShowManagerRecords,
  normalizeShowManagerShows,
  reconcileShowManagerTrackMap,
  setShowManagerTrackMapSectionEngine,
  updateShowManagerTrackMapBoundary as updateSharedShowManagerTrackMapBoundary,
  updateShowManagerTrackMapSection as updateSharedShowManagerTrackMapSection,
  type CreateShowManagerShowInput,
  type DuplicateShowManagerShowInput,
  type ShowManagerEngineId,
  type ShowManagerShowRecord,
  type ShowManagerTrackMap,
} from '../components/vyzualz/showManager/ShowManagerDomain'
import { resolvePerformancePadTransition } from '../components/vyzualz/react/renderers/reactPresetTransition'
import {
  DEFAULT_CANVAS_ORCHESTRATION_SETTINGS,
  CANVAS_MEDIA_ROLES,
  CANVAS_POOL_AUTOMATION_TRIGGER_OPTIONS,
  CANVAS_PERFORMANCE_SHOW_IDS,
  MAX_CANVAS_AUTHORED_LAYERS,
  MAX_CANVAS_STORED_AUTHORED_LAYERS,
  type CanvasAuthoredLayer,
  type CanvasControlScope,
  type CanvasLayerEffectId,
  type CanvasLayerEffectMutationResult,
  type CanvasLayerEngineOverrides,
  type CanvasLayerMutationFailureCode,
  type CanvasLayerMutationResult,
  type CanvasLayerRole,
  type CanvasMediaPoolMutationResult,
  type CanvasMediaRole,
  type CanvasOrchestrationLockKey,
  type CanvasOrchestrationSettings,
  type CanvasPoolAutomationTrigger,
  type CanvasTransitionId,
} from '../components/vyzualz/react/canvasPerformance/CanvasPerformanceTypes'
import { normalizeCanvasMediaRoleMap } from '../components/vyzualz/react/canvasPerformance/CanvasMediaRoles'
import {
  CANVAS_LEGACY_COMPATIBILITY_POOL_ID,
  addCanvasLayerEffectState,
  clearCanvasLayerEffectsState,
  getAvailableCanvasLayerEffects,
  CANVAS_LEGACY_COMPATIBILITY_POOL_NAME,
  MAX_CANVAS_MEDIA_POOLS,
  normalizeCanvasAuthoringState,
  normalizeCanvasAuthoredLayers,
  normalizeCanvasMediaIds,
  normalizeCanvasMediaPools,
  normalizeCanvasMediaPoolName,
  removeCanvasLayerEffectAtState,
  removeCanvasLayerEffectState,
  hasAnyCanvasLayerEngineOverrides,
  isCanvasMediaPoolNameAvailable,
  normalizeCanvasControlScope,
  reorderCanvasAuthoredLayers,
  resetAllCanvasLayerEngineOverridesState,
  resetCanvasLayerEngineOverridesState,
  resolveCanvasEffectiveAuthoredLayers,
  resolveCanvasPrimaryLayer,
  retargetCanvasPrimaryLayerState,
  setCanvasLayerEffectState,
  setCanvasAuthoredLayerSoloState,
  updateCanvasLayerEngineOverridesState,
  upsertCanvasCompatibilityPool,
  addCanvasPoolTextItemState,
  updateCanvasPoolTextItemState,
  removeCanvasPoolTextItemState,
} from '../components/vyzualz/react/canvasPerformance/CanvasAuthoringState'
import { normalizeCanvasCutbankSettings } from '../components/vyzualz/react/renderers/cutbank/CutbankSettings'
import { getAutoPerformanceUserDefault, subscribeAutoPerformanceUserDefault } from '../lib/autoPerformanceDefault'
import { getBpmSyncAutoEnable, subscribeBpmSyncAutoEnable } from '../lib/bpmSyncDefault'
import { applyBpmSyncDefaultToReactState, withCanvasBpmSyncOff } from './bpmSyncDefaultReact'
import { applyAutoPerformanceDefaultToReactState } from './autoPerformanceDefaultReact'
import { normalizeCanvasVhsSettings } from '../components/vyzualz/react/renderers/vhs/VhsSettings'
import { normalizeCanvasInfiniFormSettings } from '../components/vyzualz/react/renderers/infiniform/InfiniFormSettings'
import { normalizeCanvasDivinitySettings } from '../components/vyzualz/react/renderers/divinity/DivinitySettings'
import { normalizeCanvasFluiditySettings } from '../components/vyzualz/react/renderers/fluidity/FluiditySettings'
import { normalizeCanvasMorphSettings } from '../components/vyzualz/react/renderers/morph/MorphSettings'
import { normalizeCanvasTerminalSettings } from '../components/vyzualz/react/renderers/terminal/TerminalSettings'
import { normalizeCanvasCellularSettings } from '../components/vyzualz/react/renderers/cellular/CellularSettings'
import { normalizeCanvasPhaseDragSettings } from '../components/vyzualz/react/renderers/phaseDrag/PhaseDragSettings'
import { normalizeCanvasDataBleedSettings } from '../components/vyzualz/react/renderers/dataBleed/DataBleedSettings'
import { normalizeCanvasMutagenSettings } from '../components/vyzualz/react/renderers/mutagen/MutagenSettings'
import { normalizeCanvasShiftgridSettings } from '../components/vyzualz/react/renderers/shiftgrid/ShiftgridSettings'
import { CANVAS_COMPOSITION_TEMPLATES } from '../components/vyzualz/react/canvasPerformance/CanvasCompositionTemplates'
import { CANVAS_TRANSITIONS } from '../components/vyzualz/react/canvasPerformance/CanvasTransitions'
import { normalizeCanvasFracturesOverrideProfile } from '../components/vyzualz/react/canvasPerformance/CanvasFracturesPerformance'
import {
  readReactPresetFavorites,
  sanitizeReactPresetFavorites,
  writeReactPresetFavorites,
} from '../components/vyzualz/react/reactPresetLibraryState'
import { createDefaultPixGridState, DEFAULT_PIX_GRID_PRESET_ID } from '../components/vyzualz/react/pixGrid/PixGridDefaults'
import { applyPixGridPresetSettings, resetPixGridStatePreservingSelection } from '../components/vyzualz/react/pixGrid/PixGridState'
import type { PixGridPerformanceProgramId, PixGridQualityMode, PixGridQualityTier, PixGridState } from '../components/vyzualz/react/pixGrid/PixGridTypes'
import { normalizePixGridPresetSettings, normalizePixGridState } from '../components/vyzualz/react/pixGrid/PixGridValidation'
import { removeMediaFromCanvasShows, removeMediaFromPixGridPresets, removeMediaFromPixGridState } from './libraryMediaRemoval'
import { ensurePixGridCanonicalPresetIntegrity, markPixGridStateCustomized } from '../components/vyzualz/react/pixGrid/PixGridStateMigration'
import {
  applyPixGridPerformancePatch,
  applyPixGridPresentationPatch,
  applyPixGridQualityMode,
  applyPixGridRequestedQuality,
  changePixGridPerformanceProgramOnly as resolvePixGridPerformanceProgramOnly,
  clearPixGridManualOverrideState,
  type PixGridPerformancePatch,
  type PixGridPresentationPatch,
} from '../components/vyzualz/react/pixGrid/PixGridControlContract'
import { PIX_GRID_PRESET_ID_BY_PROGRAM } from '../components/vyzualz/react/pixGrid/PixGridPerformancePrograms'
import { PIX_GRID_PRESET_BY_ID } from '../components/vyzualz/react/pixGrid/PixGridPresets'
import {
  RETIRED_PIX_GRID_MARQUEE_PRESET_ID,
  sanitizeRetiredPixGridMarqueeActionCueMap,
  sanitizeRetiredPixGridMarqueeState,
} from '../components/vyzualz/react/pixGrid/PixGridRetiredPresetMigration'
import {
  createPixGridDeckDefinition,
  findPixGridDeckNameConflict,
  generatedPixGridDeckPresetId,
  normalizePixGridDeckCollection,
  normalizePixGridDeckDefinition,
  normalizePixGridDeckName,
  pixGridDeckCollectionsEqual,
  type PixGridDeckCreateInput,
  type PixGridDeckDefinition,
  type PixGridDeckMutationResult,
  type PixGridDeckUpdatePatch,
  type PixGridDeckValidationError,
} from '../components/vyzualz/react/pixGrid/PixGridDeckDomain'
import {
  reconcilePixGridDeckGeneratedPresets,
  type PixGridDeckPresetReadiness,
} from '../components/vyzualz/react/pixGrid/PixGridDeckPreset'
import {
  MAX_PIX_GRID_ACTION_CUES_PER_TRACK,
  MAX_PIX_GRID_ACTION_CUE_TRACKS,
  MAX_PIX_GRID_HISTORY,
} from '../components/vyzualz/react/pixGrid/PixGridLimits'
import {
  normalizePixGridActionCue,
  normalizePixGridActionCueMap,
  sortPixGridActionCues,
  type PixGridActionCue,
} from '../components/vyzualz/react/pixGrid/PixGridActionCues'
import { isSelectableReactEngineId, REACT_ENGINE_IDS } from '../components/vyzualz/react/reactEngineCatalog'
import {
  activateCinema2LegacyDestination,
  isCinema2LegacySourceEngineId,
  migrateLegacyPerformancePadsToCinema2,
  migrateLegacyPresetAutomationCuesToCinema2,
  migrateLegacyReactSelectionToCinema2,
  migrateLegacyTrackSectionsToCinema2,
  normalizeCinema2LegacySelectionMigration,
  resolveCinema2LegacySourceForComposition,
  resolveCinema2LegacyDestination,
  type Cinema2LegacySelectionMigration,
  type Cinema2LegacySourceIdentity,
} from '../components/vyzualz/cinema2/migration/Cinema2LegacyStateMigration'
import { normalizeTags } from '../lib/mediaOrganization'
import {
  evictFontFromCache,
  inspectFontFile,
  storeFontRuntime,
} from '../components/vyzualz/react/renderers/fontGlyphUtils'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { uploadFontFile, createFontAsset, updateFontAssetName, updateFontAssetMetadata, removeFontFile, listFontAssets, deleteFontAsset } from '../lib/fontDb'

// Maps validated MIME type to a fixed, path-safe Storage object filename.
// file.name is kept only in font_assets.file_name (DB metadata), never in the path.
const SAFE_FONT_FILENAME: Record<string, string> = {
  'font/ttf': 'font.ttf',
  'font/otf': 'font.otf',
}

function pixGridSnapshotsEqual(a: PixGridState, b: PixGridState): boolean {
  return JSON.stringify(normalizePixGridState(a)) === JSON.stringify(normalizePixGridState(b))
}

function trimPixGridHistory(stack: PixGridState[]): PixGridState[] {
  return stack.slice(Math.max(0, stack.length - MAX_PIX_GRID_HISTORY))
}

function buildPixGridHistoryPatch(
  storeState: Pick<ReactStoreState, 'pixGridState' | 'pixGridUndoStack' | 'pixGridRedoStack' | 'pixGridHistoryTransaction'>,
  nextState: PixGridState,
) {
  const current = normalizePixGridState(storeState.pixGridState)
  const next = ensurePixGridCanonicalPresetIntegrity(markPixGridStateCustomized(normalizePixGridState(nextState)))
  if (pixGridSnapshotsEqual(current, next)) return {}
  if (storeState.pixGridHistoryTransaction) return { pixGridState: next }
  return {
    pixGridState: next,
    pixGridUndoStack: trimPixGridHistory([...storeState.pixGridUndoStack, current]),
    pixGridRedoStack: [],
  }
}

const PIX_GRID_DECK_HISTORY_LIMIT = 48
const PIX_GRID_DECK_PRESET_ID_PREFIX = 'pix-grid-deck:'

type PixGridDeckSelectionSnapshot = Pick<ReactStoreState,
  | 'activeReactPresetId'
  | 'activeReactEngineId'
  | 'reactIntensity'
  | 'reactMotion'
  | 'reactGlow'
  | 'reactBassReactivity'
  | 'reactTrailDecay'
  | 'reactFogDensity'
  | 'reactParticleDensity'
  | 'pixGridState'
  | 'performanceActionEvent'
  | 'performanceActionEvents'
  | 'performanceActionToggleStates'
>

interface PixGridDeckStateGraphSnapshot {
  schemaVersion: 1
  pixGridDecks: PixGridDeckDefinition[]
  performancePads: ReactPerformancePad[]
  presetAutomationCuesByTrackId: Record<string, ReactPresetAutomationCue[]>
  favoritePresetIds: string[]
  selection: PixGridDeckSelectionSnapshot
}

type PixGridDeckHistoryEntry = PixGridDeckStateGraphSnapshot | PixGridDeckDefinition[]

function isPixGridDeckStateGraphSnapshot(value: PixGridDeckHistoryEntry): value is PixGridDeckStateGraphSnapshot {
  return !Array.isArray(value)
    && value.schemaVersion === 1
    && Array.isArray(value.pixGridDecks)
    && Array.isArray(value.performancePads)
    && typeof value.presetAutomationCuesByTrackId === 'object'
    && value.presetAutomationCuesByTrackId !== null
    && Array.isArray(value.favoritePresetIds)
    && typeof value.selection === 'object'
    && value.selection !== null
}

function capturePixGridDeckSelectionSnapshot(state: ReactStoreState): PixGridDeckSelectionSnapshot {
  return {
    activeReactPresetId: state.activeReactPresetId,
    activeReactEngineId: state.activeReactEngineId,
    reactIntensity: state.reactIntensity,
    reactMotion: state.reactMotion,
    reactGlow: state.reactGlow,
    reactBassReactivity: state.reactBassReactivity,
    reactTrailDecay: state.reactTrailDecay,
    reactFogDensity: state.reactFogDensity,
    reactParticleDensity: state.reactParticleDensity,
    pixGridState: state.pixGridState,
    performanceActionEvent: state.performanceActionEvent,
    performanceActionEvents: state.performanceActionEvents,
    performanceActionToggleStates: state.performanceActionToggleStates,
  }
}

function capturePixGridDeckStateGraph(
  state: ReactStoreState,
  favoritePresetIds = readReactPresetFavorites(),
): PixGridDeckStateGraphSnapshot {
  return {
    schemaVersion: 1,
    pixGridDecks: normalizePixGridDeckCollection(state.pixGridDecks),
    performancePads: state.performancePads,
    presetAutomationCuesByTrackId: state.presetAutomationCuesByTrackId,
    favoritePresetIds: [...favoritePresetIds],
    selection: capturePixGridDeckSelectionSnapshot(state),
  }
}

function validPixGridDeckGeneratedPresetIds(decks: readonly PixGridDeckDefinition[]): Set<string> {
  return new Set(decks.filter(deck => deck.presetCreated).map(deck => deck.generatedPresetId))
}

function reconcilePixGridDeckPixGridStateReference(
  state: PixGridState,
  presets: readonly ReactPreset[],
  validGeneratedPresetIds: ReadonlySet<string>,
): PixGridState {
  const references = [state.selectedPresetId, state.configuration.sourcePresetId]
  const hasDanglingGeneratedReference = references.some(presetId => (
    presetId?.startsWith(PIX_GRID_DECK_PRESET_ID_PREFIX)
    && !validGeneratedPresetIds.has(presetId)
  ))
  if (!hasDanglingGeneratedReference) return ensurePixGridCanonicalPresetIntegrity(state)
  const fallbackPreset = presets.find(preset => preset.engine === 'pixGrid' && !preset.pixGridDeck)
    ?? presets.find(preset => preset.engine === 'pixGrid')
    ?? null
  return fallbackPreset
    ? applyPixGridPresetSettings(state, fallbackPreset.id, fallbackPreset.pixGridSettings)
    : normalizePixGridState({
        ...state,
        selectedPresetId: null,
        configuration: {
          ...state.configuration,
          sourcePresetId: null,
        },
      })
}

function collectInvalidPixGridDeckGeneratedPresetIds(
  validPresetIds: ReadonlySet<string>,
  pads: readonly ReactPerformancePad[],
  cuesByTrackId: Readonly<Record<string, readonly ReactPresetAutomationCue[]>>,
  favoritePresetIds: readonly string[],
  activePresetId: string | null,
): Set<string> {
  const invalid = new Set<string>()
  const inspect = (presetId: string | null | undefined) => {
    if (presetId?.startsWith(PIX_GRID_DECK_PRESET_ID_PREFIX) && !validPresetIds.has(presetId)) {
      invalid.add(presetId)
    }
  }
  pads.forEach(pad => inspect(pad.presetId))
  Object.values(cuesByTrackId).forEach(cues => cues.forEach(cue => inspect(cue.presetId)))
  favoritePresetIds.forEach(inspect)
  inspect(activePresetId)
  return invalid
}

function filterPixGridDeckFavoritePresetIds(
  favoritePresetIds: readonly string[],
  removedPresetIds: ReadonlySet<string>,
): string[] {
  return favoritePresetIds.filter(presetId => !removedPresetIds.has(presetId))
}

export interface PixGridDeckReferenceState {
  performancePads: ReactPerformancePad[]
  presetAutomationCuesByTrackId: Record<string, ReactPresetAutomationCue[]>
  favoritePresetIds: string[]
  activePresetId: string | null
}

export interface PixGridDeckReferenceReconciliation extends PixGridDeckReferenceState {
  removedPresetIds: Set<string>
  activePresetRemoved: boolean
}

export function reconcilePixGridDeckReferenceState(
  validGeneratedPresetIds: ReadonlySet<string>,
  state: PixGridDeckReferenceState,
  managedGeneratedPresetIds: Iterable<string> = [],
): PixGridDeckReferenceReconciliation {
  const removedPresetIds = collectInvalidPixGridDeckGeneratedPresetIds(
    validGeneratedPresetIds,
    state.performancePads,
    state.presetAutomationCuesByTrackId,
    state.favoritePresetIds,
    state.activePresetId,
  )
  for (const presetId of managedGeneratedPresetIds) {
    if (!validGeneratedPresetIds.has(presetId)) removedPresetIds.add(presetId)
  }
  return {
    performancePads: clearReactPresetPadAssignments(state.performancePads, removedPresetIds),
    presetAutomationCuesByTrackId: removeReactPresetAutomationCueAssignments(
      state.presetAutomationCuesByTrackId,
      removedPresetIds,
    ),
    favoritePresetIds: filterPixGridDeckFavoritePresetIds(state.favoritePresetIds, removedPresetIds),
    activePresetId: state.activePresetId,
    removedPresetIds,
    activePresetRemoved: state.activePresetId != null && removedPresetIds.has(state.activePresetId),
  }
}

function trimPixGridDeckHistory(
  stack: PixGridDeckHistoryEntry[],
): PixGridDeckHistoryEntry[] {
  return stack.slice(Math.max(0, stack.length - PIX_GRID_DECK_HISTORY_LIMIT))
}

function pixGridDeckStateGraphSnapshotsEqual(
  left: PixGridDeckStateGraphSnapshot,
  right: PixGridDeckStateGraphSnapshot,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function buildPixGridDeckReconciliationPatch(
  state: ReactStoreState,
  nextDecksInput: readonly PixGridDeckDefinition[],
  options: { refreshActiveDeckPreset?: boolean } = {},
): { patch: Partial<ReactStoreState>; favoritePresetIds: string[] } {
  const nextDecks = normalizePixGridDeckCollection(nextDecksInput)
  const nextPresets = reconcilePixGridDeckGeneratedPresets(state.reactPresets, nextDecks)
  const currentFavorites = readReactPresetFavorites()
  const validGeneratedPresetIds = validPixGridDeckGeneratedPresetIds(nextDecks)
  const references = reconcilePixGridDeckReferenceState(
    validGeneratedPresetIds,
    {
      performancePads: state.performancePads,
      presetAutomationCuesByTrackId: state.presetAutomationCuesByTrackId,
      favoritePresetIds: currentFavorites,
      activePresetId: state.activeReactPresetId,
    },
    state.pixGridDecks.map(deck => deck.generatedPresetId),
  )

  const activePreset = state.activeReactPresetId
    ? nextPresets.find(preset => preset.id === state.activeReactPresetId) ?? null
    : null
  const fallbackPreset = nextPresets.find(preset => preset.engine === 'pixGrid') ?? null
  const selectionPatch = references.activePresetRemoved
    ? fallbackPreset
      ? buildPresetPatchForState(fallbackPreset, { ...state, reactPresets: nextPresets, pixGridDecks: nextDecks })
      : { activeReactPresetId: null }
    : options.refreshActiveDeckPreset && activePreset?.pixGridDeck
      ? buildPresetPatchForState(activePreset, { ...state, reactPresets: nextPresets, pixGridDecks: nextDecks })
      : {}

  return {
    patch: {
      pixGridDecks: nextDecks,
      reactPresets: nextPresets,
      performancePads: references.performancePads,
      presetAutomationCuesByTrackId: references.presetAutomationCuesByTrackId,
      ...selectionPatch,
    },
    favoritePresetIds: references.favoritePresetIds,
  }
}

function legacyPixGridDeckHistoryEntryToSnapshot(
  entry: PixGridDeckDefinition[],
  state: ReactStoreState,
): PixGridDeckStateGraphSnapshot {
  const nextDecks = normalizePixGridDeckCollection(entry)
  const nextPresets = reconcilePixGridDeckGeneratedPresets(state.reactPresets, nextDecks)
  const validGeneratedPresetIds = validPixGridDeckGeneratedPresetIds(nextDecks)
  const favoritePresetIds = readReactPresetFavorites()
  const removedPresetIds = collectInvalidPixGridDeckGeneratedPresetIds(
    validGeneratedPresetIds,
    state.performancePads,
    state.presetAutomationCuesByTrackId,
    favoritePresetIds,
    state.activeReactPresetId,
  )
  const fallbackPreset = nextPresets.find(preset => preset.engine === 'pixGrid') ?? null
  const selection = state.activeReactPresetId && removedPresetIds.has(state.activeReactPresetId) && fallbackPreset
    ? { ...capturePixGridDeckSelectionSnapshot(state), ...buildPresetPatchForState(fallbackPreset, { ...state, reactPresets: nextPresets, pixGridDecks: nextDecks }) }
    : capturePixGridDeckSelectionSnapshot(state)
  return {
    schemaVersion: 1,
    pixGridDecks: nextDecks,
    performancePads: clearReactPresetPadAssignments(state.performancePads, removedPresetIds),
    presetAutomationCuesByTrackId: removeReactPresetAutomationCueAssignments(state.presetAutomationCuesByTrackId, removedPresetIds),
    favoritePresetIds: filterPixGridDeckFavoritePresetIds(favoritePresetIds, removedPresetIds),
    selection,
  }
}

function normalizePixGridDeckHistoryEntry(
  entry: PixGridDeckHistoryEntry,
  state: ReactStoreState,
): PixGridDeckStateGraphSnapshot {
  return isPixGridDeckStateGraphSnapshot(entry)
    ? { ...entry, pixGridDecks: normalizePixGridDeckCollection(entry.pixGridDecks) }
    : legacyPixGridDeckHistoryEntryToSnapshot(entry, state)
}

function buildPixGridDeckSnapshotRestorePatch(
  state: ReactStoreState,
  snapshotInput: PixGridDeckHistoryEntry,
): { patch: Partial<ReactStoreState>; favoritePresetIds: string[] } {
  const snapshot = normalizePixGridDeckHistoryEntry(snapshotInput, state)
  const nextDecks = snapshot.pixGridDecks
  const nextPresets = reconcilePixGridDeckGeneratedPresets(state.reactPresets, nextDecks)
  const validGeneratedPresetIds = validPixGridDeckGeneratedPresetIds(nextDecks)
  const removedPresetIds = collectInvalidPixGridDeckGeneratedPresetIds(
    validGeneratedPresetIds,
    snapshot.performancePads,
    snapshot.presetAutomationCuesByTrackId,
    snapshot.favoritePresetIds,
    snapshot.selection.activeReactPresetId,
  )
  const restoredPads = clearReactPresetPadAssignments(snapshot.performancePads, removedPresetIds)
  const restoredCues = removeReactPresetAutomationCueAssignments(snapshot.presetAutomationCuesByTrackId, removedPresetIds)
  const restoredFavorites = filterPixGridDeckFavoritePresetIds(snapshot.favoritePresetIds, removedPresetIds)
  const activePresetExists = snapshot.selection.activeReactPresetId == null
    || nextPresets.some(preset => preset.id === snapshot.selection.activeReactPresetId)
  const fallbackPreset = nextPresets.find(preset => preset.engine === 'pixGrid') ?? null
  const selectionPatch = activePresetExists
    ? snapshot.selection
    : fallbackPreset
      ? buildPresetPatchForState(fallbackPreset, { ...state, reactPresets: nextPresets, pixGridDecks: nextDecks })
      : { activeReactPresetId: null }
  return {
    patch: {
      pixGridDecks: nextDecks,
      reactPresets: nextPresets,
      performancePads: restoredPads,
      presetAutomationCuesByTrackId: restoredCues,
      ...selectionPatch,
    },
    favoritePresetIds: restoredFavorites,
  }
}

function buildPixGridDeckHistoryPatch(
  storeState: ReactStoreState,
  nextDecks: readonly PixGridDeckDefinition[],
) {
  const current = normalizePixGridDeckCollection(storeState.pixGridDecks)
  const next = normalizePixGridDeckCollection(nextDecks)
  if (pixGridDeckCollectionsEqual(current, next)) return { patch: {}, favoritePresetIds: readReactPresetFavorites() }
  const reconciled = buildPixGridDeckReconciliationPatch(storeState, next)
  if (storeState.pixGridDeckHistoryTransaction) return reconciled
  return {
    patch: {
      ...reconciled.patch,
      pixGridDeckUndoStack: trimPixGridDeckHistory([
        ...storeState.pixGridDeckUndoStack,
        capturePixGridDeckStateGraph(storeState),
      ]),
      pixGridDeckRedoStack: [],
    },
    favoritePresetIds: reconciled.favoritePresetIds,
  }
}

function pixGridDeckFailure(error: PixGridDeckValidationError): PixGridDeckMutationResult {
  return { ok: false, error }
}

function hasCanonicalPixGridDeckSource(item: PixGridDeckDefinition['items'][number]): boolean {
  return /^sha256:[0-9a-f]{64}$/.test(item.source.fingerprint)
}

function pixGridDeckSourceSnapshotsEqual(
  left: PixGridDeckDefinition['items'][number]['source'],
  right: PixGridDeckDefinition['items'][number]['source'],
): boolean {
  return left.mediaRevision === right.mediaRevision
    && left.fingerprint === right.fingerprint
    && left.fileName === right.fileName
    && left.mimeType === right.mimeType
    && left.width === right.width
    && left.height === right.height
    && left.hasAlpha === right.hasAlpha
    && left.transparentBackground === right.transparentBackground
}

function isAllowedPixGridDeckSourceUpdate(
  item: PixGridDeckDefinition['items'][number],
  current: readonly PixGridDeckDefinition['items'][number][],
): boolean {
  const previous = current.find(candidate => candidate.id === item.id)
  if (!previous) return hasCanonicalPixGridDeckSource(item)
  return previous.mediaId === item.mediaId
    && pixGridDeckSourceSnapshotsEqual(previous.source, item.source)
}

function pixGridDeckSourceValidationFailure(): PixGridDeckMutationResult {
  return pixGridDeckFailure({
    code: 'invalid-deck',
    message: 'PixGrid Deck images must be linked through the validated media-ingestion service.',
    path: 'items',
  })
}

function firstPixGridDeckValidationError(
  fallback: PixGridDeckValidationError,
  issues: readonly PixGridDeckValidationError[],
): PixGridDeckValidationError {
  const rejected = issues.find(issue => 'severity' in issue && issue.severity === 'rejected')
  return rejected ?? issues[0] ?? fallback
}

// ── buildPresetPatch ──────────────────────────────────────────────────────────
// Pure helper — returns the state slice that must change whenever a preset is
// applied.  Shared by selectReactPreset, setActivePadId, and selectReactEngine
// so all three code paths produce identical side-effects.
//
// Invariant enforced by this function:
//   activeReactEngineId === activeReactPresetId's preset.engine
//
export function buildPresetPatch(
  preset: ReactPreset,
) {
  if (!isSelectableReactEngineId(preset.engine)) {
    throw new Error(`[STAGELESS] Preset "${preset.id}" belongs to retired engine "${preset.engine}" and must resolve through Cinema compatibility migration.`)
  }

  const renderSettings = {
    ...DEFAULT_REACT_PRESET_RENDER_SETTINGS,
    ...(preset.renderSettings ?? {}),
  }

  return {
    activeReactPresetId: preset.id,
    activeReactEngineId: preset.engine,
    reactIntensity:      preset.params.intensity,
    reactMotion:         preset.params.motion,
    reactGlow:           preset.params.glow,
    reactBassReactivity: preset.params.bassReactivity,
    reactTrailDecay:      renderSettings.trailDecay,
    reactFogDensity:      renderSettings.fogDensity,
    reactParticleDensity: renderSettings.particleDensity,
    ...clearPerformanceActionPatch(),
  }
}

function buildPresetPatchForState(
  preset: ReactPreset,
  state: ReactStoreState,
) {
  // Built-in PixGrid preset objects are authored application code. A persisted
  // collection can contain an older object with the same ID, so activation must
  // resolve through the source registry before constructing the live document.
  const resolvedPreset = preset.engine === 'pixGrid'
    ? PIX_GRID_PRESET_BY_ID.get(preset.id) ?? preset
    : preset
  const presetPatch = buildPresetPatch(resolvedPreset)
  const samePixGridPreset = resolvedPreset.engine === 'pixGrid'
    && state.pixGridState.selectedPresetId === resolvedPreset.id
  const patch = samePixGridPreset
    ? {
        ...presetPatch,
        reactIntensity: state.reactIntensity,
        reactMotion: state.reactMotion,
        reactGlow: state.reactGlow,
        reactBassReactivity: state.reactBassReactivity,
        reactTrailDecay: state.reactTrailDecay,
        reactFogDensity: state.reactFogDensity,
        reactParticleDensity: state.reactParticleDensity,
      }
    : presetPatch
  const pixGridPatch = resolvedPreset.engine === 'pixGrid'
    ? {
        pixGridState: samePixGridPreset
          ? ensurePixGridCanonicalPresetIntegrity(state.pixGridState, resolvedPreset.id)
          : applyPixGridPresetSettings(
              state.pixGridState,
              resolvedPreset.id,
              resolvedPreset.pixGridSettings,
            ),
      }
    : {}
  return { ...patch, ...pixGridPatch }
}

function getReactPresetControlValues(state: Pick<ReactStoreState,
  | 'reactIntensity'
  | 'reactMotion'
  | 'reactGlow'
  | 'reactBassReactivity'
  | 'reactTrailDecay'
  | 'reactFogDensity'
  | 'reactParticleDensity'
>): ReactPresetControlValues {
  return {
    intensity:       state.reactIntensity,
    motion:          state.reactMotion,
    glow:            state.reactGlow,
    bassReactivity:  state.reactBassReactivity,
    trailDecay:      state.reactTrailDecay,
    fogDensity:      state.reactFogDensity,
    particleDensity: state.reactParticleDensity,
  }
}

function getPresetPatchControlValues(
  patch: ReturnType<typeof buildPresetPatch>,
): ReactPresetControlValues {
  return {
    intensity:       patch.reactIntensity,
    motion:          patch.reactMotion,
    glow:            patch.reactGlow,
    bassReactivity:  patch.reactBassReactivity,
    trailDecay:      patch.reactTrailDecay,
    fogDensity:      patch.reactFogDensity,
    particleDensity: patch.reactParticleDensity,
  }
}

export type CinematicWorldsUiMode = 'simple' | 'advanced'

export function resolveCinematicConfigForPreset(
  preset: ReactPreset | null | undefined,
  overrides: Record<string, CinematicWorldConfig>,
): CinematicWorldConfig | null {
  if (!preset || preset.engine !== 'cinematicPortal') return null
  const override = overrides[preset.id]
  if (override) return normalizeCinematicWorldConfig(override)
  return normalizeCinematicWorldConfig(
    preset.cinematicConfig ?? createLegacyPortalCinematicConfig({ ...preset.params, ...preset.renderSettings }),
  )
}

function normalizeCinematicConfigOverrides(
  value: unknown,
  presets: ReactPreset[],
): Record<string, CinematicWorldConfig> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const cinematicPresetIds = new Set(presets.filter(preset => preset.engine === 'cinematicPortal').map(preset => preset.id))
  const normalized: Record<string, CinematicWorldConfig> = {}
  for (const [presetId, config] of Object.entries(value as Record<string, unknown>)) {
    if (!cinematicPresetIds.has(presetId)) continue
    const preset = presets.find(candidate => candidate.id === presetId && candidate.engine === 'cinematicPortal')
    const normalizedConfig = normalizeCinematicWorldConfig(config)
    if (resolveCinematicPresetProvenance(preset, normalizedConfig).status === 'modified') {
      normalized[presetId] = normalizedConfig
    }
  }
  return normalized
}

function normalizeCinematicSeedLocks(
  value: unknown,
  presets: ReactPreset[],
): Record<string, boolean> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const cinematicPresetIds = new Set(presets.filter(preset => preset.engine === 'cinematicPortal').map(preset => preset.id))
  const normalized: Record<string, boolean> = {}
  for (const [presetId, locked] of Object.entries(value as Record<string, unknown>)) {
    if (cinematicPresetIds.has(presetId) && typeof locked === 'boolean') normalized[presetId] = locked
  }
  return normalized
}

// Show Manager history snapshots canonical authored project state only; renderer/runtime state stays derived.

interface CanvasShowManagerHistorySnapshot {
  showManagerShows: ShowManagerShowRecord[]
  canvasShowManagerShows: CanvasShowManagerShow[]
  canvasShowManagerActiveShowId: string | null
  canvasShowManagerEditingShowId: string | null
  canvasShowManagerEditingSectionId: string | null
  canvasShowManagerEditingElementId: string | null
}

export interface ReactStoreState {
  activeReactPresetId: string | null
  activeReactEngineId: ReactEngineId
  reactPresets: ReactPreset[]

  // Headliner Stage 1 authoring preferences. Runtime camera resources remain outside the store.
  headlinerSettings: HeadlinerSettings
  setHeadlinerSettings: (patch: Partial<HeadlinerSettings>) => void

  // Sound Drawing XY authoring settings (word, font, preset and every Design/React/Palette value).
  xyScopeSettings: XyScopeSettings
  setXyScopeSettings: (patch: Partial<XyScopeSettings>) => void

  /** Transient Stage-23 compatibility token. Phase 4 decodes old values but never persists a new one. */
  pendingCinemaLegacySelectionMigration: Cinema2LegacySelectionMigration | null
  completeCinemaLegacySelectionMigration: () => void

  // Project-scoped Cinema 2.0 state. Live runtimes and GPU resources never enter persistence.
  cinema2Workspace: Readonly<Cinema2WorkspaceDocument>
  activateCinema2Workspace: (request: Readonly<Cinema2WorkspaceActivationRequest>) => Cinema2WorkspaceActivationResult
  storeCinema2WorkspacePresetState: (state: Readonly<Cinema2WorkspacePresetState>) => void
  archiveLegacyCinemaDocument: (legacyDocument: unknown, archivedAt?: string) => void

  // PixGrid compact, serializable authoring/runtime configuration.
  pixGridState: PixGridState
  setPixGridState: (patch: Partial<PixGridState>) => void
  setPixGridRequestedQuality: (quality: PixGridQualityTier) => void
  setPixGridQualityMode: (mode: PixGridQualityMode) => void
  setPixGridPresentation: (patch: PixGridPresentationPatch) => void
  setPixGridPerformance: (patch: PixGridPerformancePatch) => void
  loadPixGridProgramPreset: (programId: PixGridPerformanceProgramId) => void
  changePixGridPerformanceProgramOnly: (programId: PixGridPerformanceProgramId) => void
  clearPixGridManualOverride: () => void
  resetPixGridState: () => void
  setPixGridAuthoringOverlayVisible: (visible: boolean) => void
  pixGridUndoStack: PixGridState[]
  pixGridRedoStack: PixGridState[]
  pixGridHistoryTransaction: PixGridState | null
  applyPixGridAuthoringState: (nextState: PixGridState) => void
  beginPixGridHistoryTransaction: () => void
  commitPixGridHistoryTransaction: () => void
  cancelPixGridHistoryTransaction: () => void
  undoPixGridEdit: () => void
  redoPixGridEdit: () => void

  // Project-scoped PixGrid Deck definitions. Drafts and compiled/runtime data stay outside persistence.
  pixGridDecks: PixGridDeckDefinition[]
  /** Transient generation token for whole-project replacement during async Deck work. */
  pixGridDeckProjectEpoch: number
  pixGridDeckUndoStack: PixGridDeckHistoryEntry[]
  pixGridDeckRedoStack: PixGridDeckHistoryEntry[]
  pixGridDeckHistoryTransaction: PixGridDeckStateGraphSnapshot | null
  createPixGridDeck: (input: PixGridDeckCreateInput) => PixGridDeckMutationResult
  createPixGridDeckPreset: (deckId: string, readiness: PixGridDeckPresetReadiness) => PixGridDeckMutationResult
  renamePixGridDeck: (deckId: string, name: string) => PixGridDeckMutationResult
  updatePixGridDeck: (deckId: string, patch: PixGridDeckUpdatePatch) => PixGridDeckMutationResult
  deletePixGridDeck: (deckId: string) => PixGridDeckMutationResult
  replacePixGridDeckProject: (decks: readonly PixGridDeckDefinition[]) => void
  beginPixGridDeckHistoryTransaction: () => void
  commitPixGridDeckHistoryTransaction: () => void
  cancelPixGridDeckHistoryTransaction: () => void
  undoPixGridDeckEdit: () => void
  redoPixGridDeckEdit: () => void

  // Cinematic Worlds live authoring state. Preset definitions remain immutable baselines.
  cinematicConfigsByPresetId: Record<string, CinematicWorldConfig>
  cinematicSeedLocksByPresetId: Record<string, boolean>
  cinematicWorldsUiMode: CinematicWorldsUiMode

  // CANVAS persists safe media-library references. Legacy session blob URLs remain runtime-only.
  canvasEngineSettings: CanvasEngineSettings
  canvasMediaItems: CanvasMediaItem[]
  canvasMediaTimingById: Record<string, CanvasVideoTimingSettings>
  selectedCanvasMediaId: string | null
  activeCanvasMediaId: string | null
  selectedCanvasPresetId: CanvasPresetId
  canvasPresetSettings: CanvasPresetSettings
  canvasPresetOverride: CanvasPresetOverrideState | null
  canvasVideoRestartRevision: number
  canvasOrchestrationSettings: CanvasOrchestrationSettings
  /** Runtime-only authoring selection. Layer identity is independent of media identity. */
  selectedCanvasLayerId: string | null
  /** Runtime-only Engine tab editing target: the whole Canvas, or one
   * authored layer. Related to, but independent of, selectedCanvasLayerId --
   * see CanvasControlScope. */
  canvasControlScope: CanvasControlScope
  // Performance Orchestration lock-editor role. This remains independent of
  // the canonical authored-layer selection used by the Layers/Selection UI.
  canvasOrchestrationEditingLayerRole: CanvasLayerRole

  // Shared Show Manager identity/audio metadata. Persisted Shows are distinct from the transient open/edit session.
  showManagerShows: ShowManagerShowRecord[]
  showManagerEditingShowId: string | null
  loadShowManagerShowsFromCloud: () => Promise<boolean>
  createShowManagerShow: (input: CreateShowManagerShowInput) => Promise<string | null>
  duplicateShowManagerShow: (sourceShowId: string, input: DuplicateShowManagerShowInput) => Promise<string | null>
  deleteShowManagerShow: (showId: string) => Promise<boolean>
  selectShowManagerShow: (showId: string | null) => void
  ensureShowManagerAuthoringMirrors: (showId: string) => void
  replaceShowManagerSectionEngine: (showId: string, sectionId: string, engineId: ShowManagerEngineId) => boolean
  resetShowManagerSession: () => void
  reconcileShowManagerTrackMapFromAnalysis: (input: {
    showId: string
    linkedAudioTrackId: string
    analysisVersion?: string | null
    durationSec: number
    canonicalSections: readonly ReactTrackSection[]
  }) => void
  updateShowManagerTrackMapSection: (showId: string, sectionId: string, patch: Partial<ReactTrackSection>) => void
  updateShowManagerTrackMapBoundary: (
    showId: string,
    sectionId: string,
    edge: 'start' | 'end',
    newTime: number,
    neighborId: string | null,
    neighborTime: number | null,
  ) => void

  // Canvas Show Manager authoring. Shows and active identity persist; editing selection and history remain transient.
  canvasShowManagerShows: CanvasShowManagerShow[]
  canvasShowManagerActiveShowId: string | null
  canvasShowManagerEditingShowId: string | null
  canvasShowManagerEditingSectionId: string | null
  canvasShowManagerEditingElementId: string | null
  canvasShowManagerUndoStack: CanvasShowManagerHistorySnapshot[]
  canvasShowManagerRedoStack: CanvasShowManagerHistorySnapshot[]
  canvasShowManagerHistoryTransaction: CanvasShowManagerHistorySnapshot | null
  setCanvasOrchestrationSettings: (patch: Partial<CanvasOrchestrationSettings>) => void
  addCanvasAuthoredLayer: (mediaId: string, options?: Partial<Pick<CanvasAuthoredLayer, 'enabled' | 'solo' | 'ownership' | 'pinned'>> & { preserveActiveSource?: boolean }) => CanvasLayerMutationResult
  getCanvasPrimaryLayer: () => CanvasAuthoredLayer | null
  getAvailableCanvasLayerEffects: (layerId: string) => CanvasLayerEffectId[]
  addCanvasLayerEffect: (layerId: string, effectId: string) => CanvasLayerEffectMutationResult
  setCanvasLayerEffect: (layerId: string, index: number, effectId: string) => CanvasLayerEffectMutationResult
  removeCanvasLayerEffect: (layerId: string, effectId: string) => CanvasLayerEffectMutationResult
  removeCanvasLayerEffectAt: (layerId: string, index: number) => CanvasLayerEffectMutationResult
  clearCanvasLayerEffects: (layerId: string) => CanvasLayerEffectMutationResult
  updateCanvasAuthoredLayer: (layerId: string, patch: Partial<Pick<CanvasAuthoredLayer, 'mediaId' | 'enabled' | 'solo' | 'ownership' | 'pinned'>>) => CanvasLayerMutationResult
  reorderCanvasAuthoredLayer: (layerId: string, targetIndex: number) => CanvasLayerMutationResult
  duplicateCanvasAuthoredLayer: (layerId: string) => CanvasLayerMutationResult
  removeCanvasAuthoredLayer: (layerId: string) => CanvasLayerMutationResult
  setSelectedCanvasLayer: (layerId: string | null) => void
  setCanvasAuthoredLayerSolo: (layerId: string, solo: boolean) => CanvasLayerMutationResult
  setCanvasControlScope: (scope: CanvasControlScope) => void
  updateCanvasLayerEngineOverrides: (layerId: string, patch: Partial<CanvasLayerEngineOverrides>) => CanvasLayerMutationResult
  resetCanvasLayerEngineOverrides: (layerId: string) => CanvasLayerMutationResult
  resetAllCanvasLayerEngineOverrides: () => void
  createCanvasMediaPool: (name: string) => CanvasMediaPoolMutationResult
  renameCanvasMediaPool: (poolId: string, name: string) => CanvasMediaPoolMutationResult
  deleteCanvasMediaPool: (poolId: string) => CanvasMediaPoolMutationResult
  setActiveCanvasMediaPool: (poolId: string | null) => CanvasMediaPoolMutationResult | null
  addCanvasMediaToPool: (poolId: string, mediaId: string) => CanvasMediaPoolMutationResult
  addCanvasPoolText: (poolId: string, text: string) => CanvasMediaPoolMutationResult
  updateCanvasPoolText: (poolId: string, textId: string, text: string) => CanvasMediaPoolMutationResult
  removeCanvasPoolText: (poolId: string, textId: string) => CanvasMediaPoolMutationResult
  removeCanvasMediaFromPool: (poolId: string, mediaId: string) => CanvasMediaPoolMutationResult
  /** Takes a deleted library item out of every layer, pool, show, scene and engine setting that used it. */
  removeLibraryMediaReferences: (mediaId: string) => void
  toggleCanvasMediaPoolItem: (mediaId: string, selected?: boolean) => void
  setCanvasMediaRoles: (mediaId: string, roles: CanvasMediaRole[]) => void
  setCanvasLayerLock: (role: CanvasLayerRole, locked: boolean) => void
  setCanvasMediaLock: (role: CanvasLayerRole, mediaId: string | null) => void
  setCanvasOrchestrationLock: (lock: CanvasOrchestrationLockKey, locked: boolean) => void
  resetCanvasOrchestration: () => void
  setCanvasOrchestrationEditingLayerRole: (role: CanvasLayerRole) => void
  setCanvasEngineSettings: (patch: Partial<CanvasEngineSettings>) => void
  resetCanvasEngineSettings: () => void
  setCanvasAutoSelectEnabled: (enabled: boolean) => void
  applyCanvasAutoSelection: (selection: { presetId?: CanvasPresetId | null; mediaId?: string | null; label?: string | null }) => void
  clearCanvasPresetOverride: () => void
  clearCanvasMediaOverride: () => void
  selectCanvasPreset: (id: CanvasPresetId) => void
  setCanvasPresetSettings: (patch: Partial<CanvasPresetSettings>) => void
  resetCanvasPresetSettings: () => void
  addCanvasMediaItems: (items: CanvasMediaItem[]) => void
  focusCanvasMediaItem: (id: string | null) => void
  selectCanvasMediaItem: (id: string, options?: { manual?: boolean }) => void
  restartCanvasVideo: () => void
  setCanvasMediaTiming: (mediaId: string, patch: Partial<CanvasVideoTimingSettings>) => void
  removeCanvasMediaItem: (id: string) => void
  clearCanvasMediaItems: () => void
  createCanvasShowManagerShow: (name: string) => string | null
  selectCanvasShowManagerShow: (showId: string | null) => void
  selectCanvasShowManagerSection: (sectionId: string | null) => void
  selectCanvasShowManagerMediaElement: (elementId: string | null) => void
  renameCanvasShowManagerShow: (showId: string, name: string) => boolean
  updateCanvasShowManagerSectionDuration: (
    showId: string,
    sectionId: string,
    durationSec: number,
  ) => CanvasShowManagerSectionDurationEdit | null
  addCanvasShowManagerMediaElement: (input: {
    showId: string
    sectionId: string
    mediaId: string
    layer: number
    timedVideo: boolean
    sourceDurationSec?: number | null
  }) => CanvasShowManagerMediaElementMutationResult
  updateCanvasShowManagerMediaElement: (
    showId: string,
    elementId: string,
    patch: CanvasShowManagerMediaElementPatch,
    sourceDurationSec?: number | null,
  ) => CanvasShowManagerMediaElementMutationResult
  removeCanvasShowManagerMediaElement: (showId: string, elementId: string) => boolean
  deleteCanvasShowManagerShow: (showId: string) => boolean
  undoCanvasShowManagerEdit: () => void
  redoCanvasShowManagerEdit: () => void
  clearCanvasShowManagerHistory: () => void
  beginCanvasShowManagerHistoryTransaction: () => void
  commitCanvasShowManagerHistoryTransaction: () => void
  cancelCanvasShowManagerHistoryTransaction: () => void
  saveCanvasShowManagerShow: (showId: string, options?: { makeActive?: boolean }) => Promise<boolean>

  setCinematicConfigForPreset: (presetId: string, config: CinematicWorldConfig) => void
  clearCinematicConfigForPreset: (presetId: string) => void
  setCinematicSeedLocked: (presetId: string, locked: boolean) => void
  setCinematicWorldsUiMode: (mode: CinematicWorldsUiMode) => void

  // Manual track sections — stored per stable track ID so edits on Track A
  // never affect Track B.  Key '_legacy' holds sections migrated from the
  // old flat global array whose original track is unknown.
  manualTrackSectionsByTrackId: Record<string, ReactTrackSection[]>
  /** @deprecated Use selectedSectionByTrackId for per-track scoping. */
  selectedSectionId: string | null
  /** Per-track section selection. Key = trackId, value = selected section ID or null. */
  selectedSectionByTrackId: Record<string, string | null>
  /** Per-track suppressed auto section IDs. Suppressed sections are hidden from the timeline. */
  suppressedAutoSectionsByTrackId: Record<string, string[]>

  // React preset automation cues — stored per stable track ID.
  // `presetId` is the authoritative assignment; no Engine ID is stored here.
  presetAutomationCuesByTrackId: Record<string, ReactPresetAutomationCue[]>

  // Engine-scoped PixGrid action cues. Preset changes remain in presetAutomationCuesByTrackId.
  pixGridActionCuesByTrackId: Record<string, PixGridActionCue[]>

  // Global performance controls
  reactIntensity:       number
  reactMotion:          number
  reactGlow:            number
  reactBassReactivity:  number
  reactTrailDecay:      number
  reactFogDensity:      number
  reactParticleDensity: number
  /** Transient and intentionally excluded from persisted state. */
  performancePadTransition: ReactPerformancePadTransition | null

  // Actions
  /**
   * Compatibility setter. Selecting a real preset applies it through the same
   * invariant-preserving path as selectReactPreset. Null is valid only for the
   * preset-free live engines; preset-backed engines fall back to a compatible preset
   * instead of entering an invalid state. Retired engine identities normalize to Cinema 2.0.
   */
  setActiveReactPresetId: (id: string | null) => void
  /**
   * Compatibility setter. Delegates to selectReactEngine so engine and preset
   * selection cannot drift apart in memory or in the persisted snapshot.
   */
  setActiveReactEngineId: (id: ReactEngineId) => void
  /**
   * High-level engine selector for UI use.  Finds a compatible preset for the given engine,
   * applies its params/oscillatorSettings, and keeps activeReactEngineId and
   * activeReactPresetId in sync.  Use this wherever the ENGINE tab or any other UI switches
   * the active engine family.
   */
  selectReactEngine: (id: ReactEngineId) => void
  selectReactPreset: (id: string) => void
  updateReactPresetParams: (id: string, patch: Partial<ReactPresetParams>) => void

  setReactIntensity:       (v: number) => void
  setReactMotion:          (v: number) => void
  setReactGlow:            (v: number) => void
  setReactBassReactivity:  (v: number) => void
  setReactTrailDecay:      (v: number) => void
  setReactFogDensity:      (v: number) => void
  setReactParticleDensity: (v: number) => void

  setSelectedSectionId: (id: string | null) => void
  /** Sets the selected section for a specific track. Pass null sectionId to deselect. */
  setSelectedSectionIdForTrack: (trackId: string | null, sectionId: string | null) => void
  /**
   * Adds the given auto section ID to the per-track suppression list so it is
   * filtered from the resolved timeline.  Also clears selection if the suppressed
   * section was the currently-selected one for this track.
   */
  suppressAutoSection: (trackId: string, sectionId: string) => void
  /**
   * Removes a user-edited-auto override AND any suppression for the given section,
   * restoring it to its original analyzed state in the resolved timeline.
   */
  restoreAutoSection: (trackId: string, sectionId: string) => void
  /** Returns the manual sections for a specific track (empty array if none). */
  getManualSectionsForTrack: (trackId: string) => ReactTrackSection[]
  addManualSection: (trackId: string, section: ReactTrackSection) => void
  updateManualSection: (trackId: string, id: string, patch: Partial<ReactTrackSection>) => void
  removeManualSection: (trackId: string, id: string) => void
  clearManualSectionsForTrack: (trackId: string) => void

  /** Returns cues for a track sorted ascending by timeSec. Empty array if none. */
  getPresetAutomationCuesForTrack: (trackId: string) => ReactPresetAutomationCue[]
  /** Adds a cue. No-op if a cue with the same id already exists. Clamps negative timeSec to 0. */
  addPresetAutomationCue: (trackId: string, cue: ReactPresetAutomationCue) => void
  /** Applies a partial patch to a cue. Clamps timeSec to 0 if the patched value is negative. */
  updatePresetAutomationCue: (trackId: string, id: string, patch: Partial<ReactPresetAutomationCue>) => void
  /** Removes a single cue by id. */
  removePresetAutomationCue: (trackId: string, id: string) => void
  /** Removes all cues for the given track. */
  clearPresetAutomationCuesForTrack: (trackId: string) => void

  /** Returns normalized PixGrid action cues in deterministic execution order. */
  getPixGridActionCuesForTrack: (trackId: string) => PixGridActionCue[]
  addPixGridActionCue: (trackId: string, cue: PixGridActionCue) => void
  updatePixGridActionCue: (trackId: string, id: string, patch: Partial<PixGridActionCue>) => void
  duplicatePixGridActionCue: (trackId: string, id: string) => string | null
  removePixGridActionCue: (trackId: string, id: string) => void
  clearPixGridActionCuesForTrack: (trackId: string) => void

  /**
   * Commits a boundary drag edit for an automatically analyzed section.
   * If a `user-edited-auto` override for this section already exists in the
   * manual store, updates it in place.  Otherwise creates a new override
   * entry that `resolveTrackSections` will use to replace the original auto
   * section.  All existing metadata (label, type, intensity, confidence, etc.)
   * is preserved — only the fields in `patch` change.
   */
  commitAutomaticSectionOverride: (
    trackId:         string,
    originalSection: ReactTrackSection,
    patch:           Partial<ReactTrackSection>,
  ) => void

  // Performance pads
  performancePads: ReactPerformancePad[]
  activePadId: string | null
  setActivePadId: (id: string | null) => void
  updatePerformancePad: (id: string, patch: Partial<ReactPerformancePad>) => void

  // Uploaded font assets (persisted — metadata only, binary lives in cloud storage)
  oscillatorFontAssets: OscillatorFontAsset[]
  addOscillatorFontAsset: (asset: OscillatorFontAsset) => void
  renameOscillatorFontAsset: (id: string, name: string) => Promise<boolean>
  updateOscillatorFontAssetMetadata: (id: string, patch: { name: string; tags: string[]; collectionIds: string[] }) => Promise<boolean>
  removeOscillatorFontAsset: (id: string) => Promise<void>
  fontRemovePending: string | null
  fontRemoveError: string | null
  /** Why the last font detail save failed. */
  fontMetadataError: string | null
  clearOscillatorFontAssets: () => void
  /**
   * Uploads a font to the Font Library. `details` optionally names it and files it under tags and
   * collections in the same step (the media upload dialog uses this). Resolves with the new font's id, or null when the upload failed
   * (the reason is in `fontUploadError`).
   */
  uploadOscillatorFont: (file: File, details?: { name?: string; description?: string; tags?: string[]; collectionIds?: string[] }) => Promise<string | null>
  fontUploadPending: boolean
  fontUploadError: string | null
  loadOscillatorFonts: () => Promise<void>
  fontsLoadState: 'idle' | 'loading' | 'loaded' | 'error'
  fontLoadError: string | null

  /** Resets only the active engine's live render settings. Authored project content is preserved. */
  resetCurrentEngineSettings: () => void
  /** Resets React-view navigation/editor preferences without deleting authored project content. */
  resetReactViewPreferences: () => void
  /** Clears authored React project content. UI callers must require explicit confirmation. */
  clearReactProjectContent: () => void
  /** @deprecated Compatibility shim for tests and older callers. Not exposed in the React UI. */
  resetReactView: () => void

  // Generic visual performance actions (transient; excluded from persistence)
  performanceActionEvent: ReactPerformanceActionEvent | null
  performanceActionEvents: ReactPerformanceActionEvent[]
  performanceActionSeq: number
  performanceActionToggleStates: Record<string, boolean>
  triggerPerformanceAction: (actionId: string, toggleState?: boolean) => void
  clearPerformanceActions: () => void
  /** Restores the 4 starter reaction groups without deleting user-created beams or custom groups. */
}

const SHOW_MANAGER_HISTORY_LIMIT = 50

function cloneCanvasShowManagerShows(shows: readonly CanvasShowManagerShow[]): CanvasShowManagerShow[] {
  return shows.map(show => cloneCanvasShowManagerShow(show))
}

function canvasShowManagerShowsEqual(
  left: readonly CanvasShowManagerShow[],
  right: readonly CanvasShowManagerShow[],
): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function normalizeCanvasShowManagerActiveShowId(
  raw: unknown,
  shows: readonly CanvasShowManagerShow[],
): string | null {
  return typeof raw === 'string' && shows.some(show => show.id === raw) ? raw : null
}

function captureCanvasShowManagerHistorySnapshot(
  state: Pick<ReactStoreState,
    | 'showManagerShows'
    | 'canvasShowManagerShows'
    | 'canvasShowManagerActiveShowId'
    | 'canvasShowManagerEditingShowId'
    | 'canvasShowManagerEditingSectionId'
    | 'canvasShowManagerEditingElementId'
  >,
): CanvasShowManagerHistorySnapshot {
  return {
    showManagerShows: normalizeShowManagerShows(state.showManagerShows),
    canvasShowManagerShows: cloneCanvasShowManagerShows(state.canvasShowManagerShows),
    canvasShowManagerActiveShowId: state.canvasShowManagerActiveShowId,
    canvasShowManagerEditingShowId: state.canvasShowManagerEditingShowId,
    canvasShowManagerEditingSectionId: state.canvasShowManagerEditingSectionId,
    canvasShowManagerEditingElementId: state.canvasShowManagerEditingElementId,
  }
}

function trimCanvasShowManagerHistory(
  stack: CanvasShowManagerHistorySnapshot[],
): CanvasShowManagerHistorySnapshot[] {
  return stack.slice(Math.max(0, stack.length - SHOW_MANAGER_HISTORY_LIMIT))
}

function buildCanvasShowManagerHistoryMutationPatch(
  state: Pick<ReactStoreState,
    | 'showManagerShows'
    | 'canvasShowManagerShows'
    | 'canvasShowManagerActiveShowId'
    | 'canvasShowManagerEditingShowId'
    | 'canvasShowManagerEditingSectionId'
    | 'canvasShowManagerEditingElementId'
    | 'canvasShowManagerUndoStack'
    | 'canvasShowManagerRedoStack'
    | 'canvasShowManagerHistoryTransaction'
  >,
  patch: Partial<Pick<ReactStoreState,
    | 'canvasShowManagerShows'
    | 'canvasShowManagerActiveShowId'
    | 'canvasShowManagerEditingShowId'
    | 'canvasShowManagerEditingSectionId'
    | 'canvasShowManagerEditingElementId'
  >>,
) {
  const nextShows = patch.canvasShowManagerShows ?? state.canvasShowManagerShows
  if (canvasShowManagerShowsEqual(state.canvasShowManagerShows, nextShows)) return patch
  if (state.canvasShowManagerHistoryTransaction) return patch
  return {
    ...patch,
    canvasShowManagerUndoStack: trimCanvasShowManagerHistory([
      ...state.canvasShowManagerUndoStack,
      captureCanvasShowManagerHistorySnapshot(state),
    ]),
    canvasShowManagerRedoStack: [],
  }
}

function restoreCanvasShowManagerHistorySnapshot(
  snapshot: CanvasShowManagerHistorySnapshot,
) {
  const sharedShows = normalizeShowManagerShows(snapshot.showManagerShows)
  const shows = cloneCanvasShowManagerShows(snapshot.canvasShowManagerShows)
  const activeShowId = normalizeCanvasShowManagerActiveShowId(
    snapshot.canvasShowManagerActiveShowId,
    shows,
  )
  const editingShow = shows.find(show => show.id === snapshot.canvasShowManagerEditingShowId) ?? null
  const editingSectionId = editingShow?.sections.some(section => section.id === snapshot.canvasShowManagerEditingSectionId)
    ? snapshot.canvasShowManagerEditingSectionId
    : editingShow?.sections[0]?.id ?? null
  const editingElementId = editingShow?.mediaElements.some(element => element.id === snapshot.canvasShowManagerEditingElementId)
    ? snapshot.canvasShowManagerEditingElementId
    : null
  return {
    showManagerShows: sharedShows,
    canvasShowManagerShows: shows,
    canvasShowManagerActiveShowId: activeShowId,
    canvasShowManagerEditingShowId: editingShow?.id ?? null,
    canvasShowManagerEditingSectionId: editingSectionId,
    canvasShowManagerEditingElementId: editingElementId,
  }
}

function canvasShowManagerSectionsToTrackSections(show: CanvasShowManagerShow): ReactTrackSection[] {
  const ranges = getCanvasShowManagerSectionRanges(show)
  return show.sections.map((section, index) => {
    const range = ranges[index]
    return {
      id: section.id,
      label: section.label,
      type: section.type,
      startSec: range?.startSec ?? 0,
      endSec: range?.endSec ?? Math.max(0.001, section.durationSec),
      intensity: section.type === 'drop' ? 1 : section.type === 'build' || section.type === 'preDrop' ? 0.8 : 0.55,
      source: 'user-created' as const,
    }
  })
}

function resolveLegacyShowManagerTrackMap(
  state: Pick<ReactStoreState, 'canvasShowManagerShows'>,
  show: ShowManagerShowRecord,
  canonical: ShowManagerTrackMap,
): ShowManagerTrackMap | null {
  for (const engineId of show.engineIds) {
    if (engineId === 'canvas') {
      const canvasShow = state.canvasShowManagerShows.find(candidate => candidate.id === show.id)
      if (canvasShow && canvasShow.sections.length > 0 && !isCanvasShowManagerGeneratedDefaultTimeline(canvasShow)) {
        return createLegacyAuthoredShowManagerTrackMap({
          linkedAudioTrackId: show.linkedAudioTrackId!,
          sections: canvasShowManagerSectionsToTrackSections(canvasShow),
          durationSec: canonical.durationSec,
        })
      }
    }
  }
  return null
}

function buildShowManagerTrackMapMirrorPatch(
  state: Pick<ReactStoreState,
    | 'canvasShowManagerShows'
    | 'canvasShowManagerEditingShowId'
    | 'canvasShowManagerEditingSectionId'
  >,
  showId: string,
  trackMap: ShowManagerTrackMap,
): Partial<ReactStoreState> {
  const canvasShows = state.canvasShowManagerShows.map(show => show.id === showId
    ? syncCanvasShowManagerSectionsToTrackMap(show, trackMap.sections)
    : show)
  const canvasShow = canvasShows.find(show => show.id === showId) ?? null
  const canvasSelectionValid = canvasShow?.sections.some(section => section.id === state.canvasShowManagerEditingSectionId) ?? false
  return {
    canvasShowManagerShows: canvasShows,
    ...(state.canvasShowManagerEditingShowId === showId && !canvasSelectionValid
      ? { canvasShowManagerEditingSectionId: canvasShow?.sections[0]?.id ?? null }
      : {}),
  }
}

function ensureShowManagerAuthoringMirrorsPatch(
  state: ReactStoreState,
  showId: string,
): Partial<ReactStoreState> {
  const sharedShow = state.showManagerShows.find(show => show.id === showId) ?? null
  if (!sharedShow) return {}
  const trackSections = sharedShow.trackMap?.sections ?? []

  let canvasShows = state.canvasShowManagerShows
  if (!canvasShows.some(show => show.id === showId)) {
    let canvasShow: CanvasShowManagerShow = { ...createCanvasShowManagerShow(sharedShow.name, showId), sections: [] }
    if (trackSections.length > 0) canvasShow = syncCanvasShowManagerSectionsToTrackMap(canvasShow, trackSections)
    canvasShows = [...canvasShows, canvasShow]
  }

  const canvasShow = canvasShows.find(show => show.id === showId) ?? null
  const preferredSectionId = sharedShow.trackMap?.sections[0]?.id ?? null
  return {
    ...(canvasShows !== state.canvasShowManagerShows ? { canvasShowManagerShows: canvasShows } : {}),
    canvasShowManagerEditingShowId: showId,
    canvasShowManagerEditingSectionId: canvasShow?.sections.some(section => section.id === state.canvasShowManagerEditingSectionId)
      ? state.canvasShowManagerEditingSectionId
      : preferredSectionId,
  }
}

function assignShowManagerSectionEngine(
  show: ShowManagerShowRecord,
  sectionId: string,
  engineId: ShowManagerEngineId,
): ShowManagerShowRecord | null {
  if (!show.trackMap) return null
  const section = show.trackMap.sections.find(candidate => candidate.id === sectionId)
  if (!section || (section.engineId && section.engineId !== engineId)) return null
  if (section.engineId === engineId && show.engineIds.includes(engineId)) return show
  const trackMap = section.engineId === engineId
    ? show.trackMap
    : setShowManagerTrackMapSectionEngine(show.trackMap, sectionId, engineId)
  return {
    ...show,
    engineIds: show.engineIds.includes(engineId) ? show.engineIds : [...show.engineIds, engineId],
    trackMap,
  }
}

function engineIdsForShowManagerTrackMap(trackMap: ShowManagerTrackMap): ShowManagerEngineId[] {
  return Array.from(new Set(trackMap.sections.flatMap(section => (
    section.engineId === 'pixGrid' || section.engineId === 'canvas'
      ? [section.engineId]
      : []
  ))))
}

function buildSharedShowManagerTrackMapHistoryPatch(
  state: ReactStoreState,
  patch: Partial<ReactStoreState>,
): Partial<ReactStoreState> {
  const nextShowManagerShows = patch.showManagerShows ?? state.showManagerShows
  if (JSON.stringify(nextShowManagerShows) === JSON.stringify(state.showManagerShows)) return patch
  return {
    ...patch,
    ...(state.canvasShowManagerHistoryTransaction ? {} : {
      canvasShowManagerUndoStack: trimCanvasShowManagerHistory([
        ...state.canvasShowManagerUndoStack,
        captureCanvasShowManagerHistorySnapshot(state),
      ]),
      canvasShowManagerRedoStack: [],
    }),
  }
}

function buildCanvasShowManagerActivationPatch(state: ReactStoreState): Partial<ReactStoreState> {
  return {
    activeReactEngineId: 'canvas',
    activeReactPresetId: null,
    performancePadTransition: null,
    pixGridState: normalizePixGridState({
      ...state.pixGridState,
      authoringOverlayVisible: false,
    }),
    pixGridHistoryTransaction: null,
  }
}

export function resolveActivePerformanceActionTarget(
  state: Pick<ReactStoreState, 'activeReactEngineId' | 'activeReactPresetId' | 'reactPresets' | 'cinematicConfigsByPresetId'>,
): ReactPerformanceActionTarget {
  if (state.activeReactEngineId !== 'cinematicPortal') return { engineId: state.activeReactEngineId }
  const preset = state.activeReactPresetId
    ? state.reactPresets.find(candidate => candidate.id === state.activeReactPresetId)
    : null
  const config = resolveCinematicConfigForPreset(preset, state.cinematicConfigsByPresetId)
  return { engineId: 'cinematicPortal', ...(config ? { worldId: config.worldMode } : {}) }
}

function clearPerformanceActionPatch() {
  return {
    performanceActionEvent: null as ReactPerformanceActionEvent | null,
    performanceActionEvents: [] as ReactPerformanceActionEvent[],
    performanceActionToggleStates: {} as Record<string, boolean>,
  }
}

const MAX_PERFORMANCE_ACTION_EVENTS = 64

function sanitizeLiveTrackSection(section: ReactTrackSection): ReactTrackSection {
  if (section.engineId == null || isSelectableReactEngineId(section.engineId)) return section
  if (section.engineId === 'cinema' || isCinema2LegacySourceEngineId(section.engineId)) {
    return migrateLegacyTrackSectionsToCinema2([section], resolveCinema2SourceForLegacyComposition)[0]!
  }
  const { engineId: _retiredEngineId, ...safeSection } = section
  return safeSection
}

function isLivePresetId(presets: readonly ReactPreset[], presetId: string | null | undefined): boolean {
  return typeof presetId === 'string'
    && presets.some(preset => preset.id === presetId && isSelectableReactEngineId(preset.engine))
}

function isLiveAutomationCueDestination(
  presets: readonly ReactPreset[],
  cue: Pick<ReactPresetAutomationCue, 'presetId' | 'destination'>,
): boolean {
  if (isLivePresetId(presets, cue.presetId)) return true
  if (!cue.destination) return false
  if (cue.destination.engineId === 'cinema2') {
    const result = activateCinema2WorkspaceDocument(createEmptyCinema2WorkspaceDocument(), {
      presetId: cue.destination.presetId as Cinema2PresetId,
      ...(cue.destination.variantId ? { look: { id: cue.destination.variantId } } : {}),
      ...(cue.destination.parameterPatch
        ? { parameterPatch: cue.destination.parameterPatch as Record<string, Cinema2JsonValue> }
        : {}),
    })
    return result.ok
  }
  return presets.some(preset => (
    preset.id === cue.destination?.presetId
    && preset.engine === cue.destination.engineId
    && isSelectableReactEngineId(preset.engine)
  ))
}

function resolveCinema2SourceForLegacyComposition(compositionId: string): Cinema2LegacySourceIdentity | null {
  return resolveCinema2LegacySourceForComposition(compositionId)
}


function resolveLegacyPresetSelectionMigration(
  presets: readonly ReactPreset[],
  presetId: string,
): Cinema2LegacySelectionMigration | null {
  const preset = presets.find(candidate => candidate.id === presetId)
  return preset?.engine === 'cinematicPortal'
    ? normalizeCinema2LegacySelectionMigration('cinematicPortal', preset.id)
    : null
}

const LEGACY_CINEMATIC_FALLBACK_PRESET_ID = 'preset-singularity-crown'
const INITIAL_PRESET_ID: string | null = null
const INITIAL_ENGINE_ID: ReactEngineId = 'cinema2'

const LEGACY_SHADER_PRESET_IDS = new Set([
  'preset-neon-energy-cloud',
  'preset-lava-tunnel',
  'preset-synth-sun',
  'preset-dot-warp',
  'preset-festival-burst',
])

const RETIRED_REACT_PRESET_REPLACEMENTS = new Map<string, string>([
  // Retired Legacy Portal and audited Cinematic Worlds presets fall back to the
  // first live Cinematic World without keeping their removed definitions alive.
  ['preset-dream-gate', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-crimson-rift', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-emerald-fog', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-portal-overload', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-quiet-ruins', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-titan-seal', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-sunken-oracle', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-ascension-array', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-placid-veil', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-bass-breach', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-prismatic-amnion', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-starlit-basilica', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-solar-nave', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-void-choir', LEGACY_CINEMATIC_FALLBACK_PRESET_ID],
  ['preset-rgb-plane-shift', 'preset-red-club-crossfire'],
  ['preset-ceiling-lattice-overload', 'preset-red-club-crossfire'],
  ['preset-magenta-cyan-festival-fan', 'preset-red-club-crossfire'],
  ['preset-blinder-cryo-drop', 'preset-red-club-crossfire'],
  ['preset-white-fog-cathedral', 'preset-red-club-crossfire'],
  [RETIRED_PIX_GRID_MARQUEE_PRESET_ID, DEFAULT_PIX_GRID_PRESET_ID],
])

const RETIRED_REACT_PRESET_IDS = new Set(RETIRED_REACT_PRESET_REPLACEMENTS.keys())

/** Historical persisted identifier only. It must never be used as a new catalog entry. */
export const RETIRED_NEON_LATTICE_ENGINE_ID = 'neonLattice'

/**
 * Frozen historical IDs are kept here rather than derived from the live preset
 * catalog so later removal patches can still recognize old project snapshots.
 */
export const RETIRED_NEON_LATTICE_BUILT_IN_PRESET_IDS = new Set<string>([
  'preset-nl-acid-magenta',
  'preset-nl-drmvyz-lattice',
  'preset-nl-sparse-starlines',
  'preset-nl-overload-matrix',
  'preset-nl-reverie-keygrid',
])

const RETIRED_NEON_ACTION_PREFIX = `${RETIRED_NEON_LATTICE_ENGINE_ID}.`
const RETIRED_NEON_ACTION_PREFIX_NORMALIZED = normalizeRetiredNeonIdentifier(RETIRED_NEON_ACTION_PREFIX)
const RETIRED_NL_TRIGGER_PREFIX_NORMALIZED = 'nltrigger'
const RETIRED_TRIGGER_NEON_LATTICE_KEY_NORMALIZED = 'triggerneonlattice'
const RETIRED_NEON_ACTION_FIELDS = [
  'action',
  'actionId',
  'performanceAction',
  'performanceActionId',
  'visualAction',
  'visualActionId',
] as const

function normalizeRetiredNeonIdentifier(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isRetiredNeonIdentifier(value: string): boolean {
  return normalizeRetiredNeonIdentifier(value) === normalizeRetiredNeonIdentifier(RETIRED_NEON_LATTICE_ENGINE_ID)
}

function isRetiredNeonFieldKey(key: string): boolean {
  const normalized = normalizeRetiredNeonIdentifier(key)
  return normalized.includes(normalizeRetiredNeonIdentifier(RETIRED_NEON_LATTICE_ENGINE_ID))
    || normalized === RETIRED_TRIGGER_NEON_LATTICE_KEY_NORMALIZED
    || normalized.startsWith(RETIRED_NL_TRIGGER_PREFIX_NORMALIZED)
}

function isRetiredNeonEngine(value: unknown): boolean {
  return typeof value === 'string' && isRetiredNeonIdentifier(value)
}

function isRetiredNeonActionString(value: string): boolean {
  const normalized = normalizeRetiredNeonIdentifier(value)
  return value.startsWith(RETIRED_NEON_ACTION_PREFIX)
    || normalized.startsWith(RETIRED_NEON_ACTION_PREFIX_NORMALIZED)
    || normalized === RETIRED_TRIGGER_NEON_LATTICE_KEY_NORMALIZED
    || normalized.startsWith(RETIRED_NL_TRIGGER_PREFIX_NORMALIZED)
}

function isRetiredNeonActionValue(value: unknown): boolean {
  if (typeof value === 'string') {
    return isRetiredNeonActionString(value)
  }
  if (!isRecord(value)) return false
  if (isRetiredNeonEngine(value.engine) || isRetiredNeonEngine(value.engineId)) return true
  if (isRecord(value.target) && isRetiredNeonEngine(value.target.engineId)) return true
  return RETIRED_NEON_ACTION_FIELDS.some(field => isRetiredNeonActionValue(value[field]))
}

function referencesRetiredNeonAction(value: Record<string, unknown>): boolean {
  if (isRetiredNeonEngine(value.engine) || isRetiredNeonEngine(value.engineId)) return true
  if (isRecord(value.target) && isRetiredNeonEngine(value.target.engineId)) return true
  return RETIRED_NEON_ACTION_FIELDS.some(field => isRetiredNeonActionValue(value[field]))
}

function collectRetiredNeonPresetIds(value: unknown): Set<string> {
  const retired = new Set(RETIRED_NEON_LATTICE_BUILT_IN_PRESET_IDS)
  if (!Array.isArray(value)) return retired
  for (const rawPreset of value) {
    if (!isRecord(rawPreset)) continue
    const presetId = typeof rawPreset.id === 'string' ? rawPreset.id : null
    if (presetId && (
      RETIRED_NEON_LATTICE_BUILT_IN_PRESET_IDS.has(presetId)
      || isRetiredNeonEngine(rawPreset.engine)
      || isRetiredNeonEngine(rawPreset.engineId)
    )) {
      retired.add(presetId)
    }
  }
  return retired
}

function stripRetiredNeonFields<T extends Record<string, unknown>>(value: T): T {
  let next: Record<string, unknown> | null = null
  for (const key of Object.keys(value)) {
    if (!isRetiredNeonFieldKey(key)) continue
    next ??= { ...value }
    delete next[key]
  }
  return (next ?? value) as T
}

function sanitizeRetiredNeonPresetCollection(
  value: unknown,
  retiredPresetIds: ReadonlySet<string>,
): unknown {
  if (!Array.isArray(value)) return value
  return value.flatMap((rawPreset) => {
    if (!isRecord(rawPreset)) return [rawPreset]
    const presetId = typeof rawPreset.id === 'string' ? rawPreset.id : null
    if (
      (presetId != null && retiredPresetIds.has(presetId))
      || isRetiredNeonEngine(rawPreset.engine)
      || isRetiredNeonEngine(rawPreset.engineId)
    ) return []

    let preset = stripRetiredNeonFields(rawPreset)
    if (Array.isArray(preset.scenes)) {
      const removedSceneIds = new Set<string>()
      const scenes = preset.scenes.filter((scene) => {
        if (!isRecord(scene)) return true
        const remove = isRetiredNeonEngine(scene.engine) || isRetiredNeonEngine(scene.engineId)
        if (remove && typeof scene.id === 'string') removedSceneIds.add(scene.id)
        return !remove
      })
      if (scenes.length !== preset.scenes.length) {
        preset = { ...preset, scenes }
        if (Array.isArray(preset.sectionMappings) && removedSceneIds.size > 0) {
          preset.sectionMappings = preset.sectionMappings.filter(mapping => (
            !isRecord(mapping)
            || typeof mapping.sceneId !== 'string'
            || !removedSceneIds.has(mapping.sceneId)
          ))
        }
      }
    }
    return [preset]
  })
}

function sanitizeRetiredNeonPads(
  value: unknown,
  retiredPresetIds: ReadonlySet<string>,
): unknown {
  if (!Array.isArray(value)) return value
  return value.map((rawPad) => {
    if (!isRecord(rawPad)) return rawPad
    let next: Record<string, unknown> | null = null
    if (typeof rawPad.presetId === 'string' && retiredPresetIds.has(rawPad.presetId)) {
      next = { ...rawPad, presetId: null }
    }
    for (const field of RETIRED_NEON_ACTION_FIELDS) {
      if (!isRetiredNeonActionValue(rawPad[field])) continue
      next ??= { ...rawPad }
      next[field] = null
    }
    return next ?? rawPad
  })
}

function sanitizeRetiredNeonAutomation(
  value: unknown,
  retiredPresetIds: ReadonlySet<string>,
): unknown {
  if (!isRecord(value)) return value
  const next: Record<string, unknown> = {}
  for (const [trackId, rawCues] of Object.entries(value)) {
    if (!Array.isArray(rawCues)) {
      next[trackId] = rawCues
      continue
    }
    next[trackId] = rawCues.filter((cue) => {
      if (!isRecord(cue)) return true
      if (typeof cue.presetId === 'string' && retiredPresetIds.has(cue.presetId)) return false
      return !referencesRetiredNeonAction(cue)
    })
  }
  return next
}

function sanitizeRetiredNeonTrackSections(value: unknown): unknown {
  const sanitizeSection = (section: unknown): unknown => {
    if (!isRecord(section)) return section
    if (!isRetiredNeonEngine(section.engineId) && !isRetiredNeonEngine(section.engine)) return section
    const next = { ...section }
    if (isRetiredNeonEngine(next.engineId)) delete next.engineId
    if (isRetiredNeonEngine(next.engine)) delete next.engine
    return next
  }
  if (Array.isArray(value)) return value.map(sanitizeSection)
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([trackId, sections]) => [
    trackId,
    Array.isArray(sections) ? sections.map(sanitizeSection) : sections,
  ]))
}

function removeRetiredPresetRecordEntries(
  value: unknown,
  retiredPresetIds: ReadonlySet<string>,
): unknown {
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).filter(([presetId]) => !retiredPresetIds.has(presetId)))
}

function sanitizeRetiredNeonPerformanceRuntime(state: Record<string, unknown>): Record<string, unknown> {
  let next = stripRetiredNeonFields(state)
  if (isRecord(next.performanceActionEvent) && referencesRetiredNeonAction(next.performanceActionEvent)) {
    next = { ...next, performanceActionEvent: null }
  }
  if (Array.isArray(next.performanceActionEvents)) {
    next = {
      ...next,
      performanceActionEvents: next.performanceActionEvents.filter(event => (
        !isRecord(event) || !referencesRetiredNeonAction(event)
      )),
    }
  }
  if (isRecord(next.performanceActionToggleStates)) {
    next = {
      ...next,
      performanceActionToggleStates: Object.fromEntries(
        Object.entries(next.performanceActionToggleStates)
          .filter(([actionId]) => !isRetiredNeonActionValue(actionId)),
      ),
    }
  }
  return next
}

/**
 * Removes historical Neon Lattice references from persisted or imported React
 * state. This intentionally does not mutate the live engine catalog or runtime
 * fields; the tombstone only prevents retired data from surviving persistence or imports.
 */
export function sanitizeRetiredNeonLatticeReactState(persistedState: unknown): Record<string, unknown> {
  const rawState = isRecord(persistedState) ? persistedState : {}
  const retiredPresetIds = collectRetiredNeonPresetIds(rawState.reactPresets)
  const sanitizedPresets = sanitizeRetiredNeonPresetCollection(rawState.reactPresets, retiredPresetIds)
  let state = sanitizeRetiredNeonPerformanceRuntime({
    ...rawState,
    ...(Array.isArray(rawState.reactPresets) ? { reactPresets: sanitizedPresets } : {}),
    ...(rawState.performancePads !== undefined
      ? { performancePads: sanitizeRetiredNeonPads(rawState.performancePads, retiredPresetIds) }
      : {}),
    ...(rawState.presetAutomationCuesByTrackId !== undefined
      ? { presetAutomationCuesByTrackId: sanitizeRetiredNeonAutomation(rawState.presetAutomationCuesByTrackId, retiredPresetIds) }
      : {}),
    ...(rawState.manualTrackSectionsByTrackId !== undefined
      ? { manualTrackSectionsByTrackId: sanitizeRetiredNeonTrackSections(rawState.manualTrackSectionsByTrackId) }
      : {}),
    ...(rawState.manualTrackSections !== undefined
      ? { manualTrackSections: sanitizeRetiredNeonTrackSections(rawState.manualTrackSections) }
      : {}),
    ...(rawState.cinematicConfigsByPresetId !== undefined
      ? { cinematicConfigsByPresetId: removeRetiredPresetRecordEntries(rawState.cinematicConfigsByPresetId, retiredPresetIds) }
      : {}),
    ...(rawState.cinematicSeedLocksByPresetId !== undefined
      ? { cinematicSeedLocksByPresetId: removeRetiredPresetRecordEntries(rawState.cinematicSeedLocksByPresetId, retiredPresetIds) }
      : {}),
  })

  const validPresets = [
    ...DEFAULT_REACT_PRESETS.filter(preset => !RETIRED_NEON_LATTICE_BUILT_IN_PRESET_IDS.has(preset.id)),
    ...(Array.isArray(sanitizedPresets)
      ? sanitizedPresets.filter((preset): preset is ReactPreset => (
          isRecord(preset)
          && typeof preset.id === 'string'
          && isSelectableReactEngineId(preset.engine)
        ))
      : []),
  ]
  const validPresetById = new Map(validPresets.map(preset => [preset.id, preset]))
  const activePresetId = typeof state.activeReactPresetId === 'string' ? state.activeReactPresetId : null
  const activeEngineId = typeof state.activeReactEngineId === 'string' ? state.activeReactEngineId : null
  const activePreset = activePresetId ? validPresetById.get(activePresetId) ?? null : null
  const activePresetWasRetired = activePresetId != null && retiredPresetIds.has(activePresetId)
  const validPresetFreeSelection = (
    activeEngineId === 'shaderPads'
    || activeEngineId === 'canvas'
    || activeEngineId === 'canvasV2'
    || activeEngineId === 'headliner'
    || activeEngineId === 'xyScope'
  ) && activePresetId == null
  const validPresetSelection = activeEngineId != null
    && activeEngineId !== RETIRED_NEON_LATTICE_ENGINE_ID
    && activePreset != null
    && activePreset.engine === activeEngineId

  const hasPersistedSelection = 'activeReactPresetId' in state || 'activeReactEngineId' in state
  if (hasPersistedSelection && (activePresetWasRetired || (!validPresetFreeSelection && !validPresetSelection))) {
    state = {
      ...state,
      activeReactPresetId: INITIAL_PRESET_ID,
      activeReactEngineId: INITIAL_ENGINE_ID,
    }
  }
  return state
}

/** LaserDMX was removed. Frozen here so old projects and imports can still be recognized. */
const RETIRED_LASER_DMX_ENGINE_ID = 'laserDmx'
const RETIRED_LASER_DMX_BUILT_IN_PRESET_IDS = [
  'preset-laser-dmx-beam-matrix',
  'preset-laser-dmx-default',
  'preset-laser-dmx-fan-sweep',
  'preset-laser-dmx-drop-cage',
  'preset-laser-dmx-constellation',
  'preset-laser-dmx-build-tunnel',
  'preset-laser-dmx-vocal-skywriter',
  'preset-red-club-crossfire',
]

/** Drops saved LaserDMX settings, presets, pads and cues. Safe to run on every load. */
export function sanitizeRetiredLaserDmxState(persistedState: unknown): Record<string, unknown> {
  const state = Object.fromEntries(
    Object.entries(isRecord(persistedState) ? persistedState : {}).filter(([key]) => !/laserDmx/i.test(key)),
  )
  const retiredPresetIds = new Set(RETIRED_LASER_DMX_BUILT_IN_PRESET_IDS)
  const isRetired = (value: unknown): boolean => {
    if (!isRecord(value)) return false
    return value.engine === RETIRED_LASER_DMX_ENGINE_ID
      || (isRecord(value.destination) && value.destination.engineId === RETIRED_LASER_DMX_ENGINE_ID)
      || (typeof value.presetId === 'string' && retiredPresetIds.has(value.presetId))
  }
  if (Array.isArray(state.reactPresets)) {
    state.reactPresets = state.reactPresets.filter((preset) => {
      if (!isRecord(preset) || typeof preset.id !== 'string') return true
      if (preset.engine === RETIRED_LASER_DMX_ENGINE_ID) retiredPresetIds.add(preset.id)
      return !retiredPresetIds.has(preset.id)
    })
  }
  if (Array.isArray(state.performancePads)) {
    state.performancePads = state.performancePads.map(pad => isRetired(pad)
      ? { ...(pad as object), presetId: null, destination: null, label: 'Empty', color: '#3a4650', colorAssigned: false }
      : pad)
  }
  if (isRecord(state.presetAutomationCuesByTrackId)) {
    state.presetAutomationCuesByTrackId = Object.fromEntries(
      Object.entries(state.presetAutomationCuesByTrackId).map(([trackId, cues]) => (
        [trackId, Array.isArray(cues) ? cues.filter(cue => !isRetired(cue)) : cues]
      )),
    )
  }
  return state
}

function replaceRetiredReactPresetId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return RETIRED_REACT_PRESET_REPLACEMENTS.get(value) ?? value
}

function removeRetiredReactPresets(presets: ReactPreset[]): ReactPreset[] {
  return presets.filter(preset => !RETIRED_REACT_PRESET_IDS.has(preset.id))
}

function clearReactPresetPadAssignments(
  pads: ReactPerformancePad[],
  removedPresetIds: ReadonlySet<string>,
): ReactPerformancePad[] {
  return pads.map(pad => pad.presetId && removedPresetIds.has(pad.presetId)
    ? { ...pad, presetId: null, label: 'Empty', color: '#3a4650' }
    : pad)
}

function repairRetiredReactPresetPadAssignments(pads: ReactPerformancePad[]): ReactPerformancePad[] {
  return pads.map((pad) => {
    if (!pad.presetId || !RETIRED_REACT_PRESET_IDS.has(pad.presetId)) return pad
    if (pad.presetId === RETIRED_PIX_GRID_MARQUEE_PRESET_ID) {
      return { ...pad, presetId: DEFAULT_PIX_GRID_PRESET_ID }
    }
    return { ...pad, presetId: null, label: 'Empty', color: '#3a4650' }
  })
}

function removeReactPresetAutomationCueAssignments(
  cuesByTrackId: Record<string, ReactPresetAutomationCue[]>,
  removedPresetIds: ReadonlySet<string>,
): Record<string, ReactPresetAutomationCue[]> {
  return Object.fromEntries(Object.entries(cuesByTrackId).map(([trackId, cues]) => [
    trackId,
    cues.filter(cue => !cue.presetId || !removedPresetIds.has(cue.presetId)),
  ]))
}

function repairRetiredPresetAutomationCues(value: unknown): unknown {
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([trackId, rawCues]) => [
    trackId,
    Array.isArray(rawCues)
      ? rawCues.flatMap((cue) => {
          if (!isRecord(cue) || typeof cue.presetId !== 'string') return [cue]
          if (cue.presetId === RETIRED_PIX_GRID_MARQUEE_PRESET_ID) {
            return [{ ...cue, presetId: DEFAULT_PIX_GRID_PRESET_ID }]
          }
          return RETIRED_REACT_PRESET_IDS.has(cue.presetId) ? [] : [cue]
        })
      : rawCues,
  ]))
}


/**
 * Built-in presets of the retired legacy Sound Drawing engine (`oscilloscope`), each with the Sound Drawing XY preset that replaces it on
 * performance pads (the same pairs as the default pads).
 */
const RETIRED_SOUND_DRAWING_XY_REPLACEMENTS: ReadonlyMap<string, string> = new Map([
  ['preset-xy-cyan-scope', 'conversation'],
  ['preset-lissajous-flower', 'clean-scope'],
  ['preset-spiral-signal', 'storm'],
  ['preset-radial-voice', 'init'],
  ['preset-neon-text-trace', 'textV2'],
  ['preset-glyph-circle-pulse', 'solids'],
  ['preset-bass-triangle-reactor', 'octa'],
  ['preset-infinity-signal', 'phase-portal'],
  ['preset-drmvyz-text-trace', 'textV2'],
  ['preset-star-drop-burst', 'cubes'],
  ['preset-svg-glyph-slot', 'conversation'],
])

/** Persisted slices that belonged only to the legacy Sound Drawing engine. */
const RETIRED_SOUND_DRAWING_STATE_KEYS = [
  'oscillatorSettings',
  'soundDrawingPerformanceSettings',
  'oscillatorGlyphAssets',
  'soundDrawingLayersByTrackId',
  'soundDrawingClipsByTrackId',
] as const

/**
 * Retires the legacy Sound Drawing engine (`oscilloscope`) in persisted or imported state. Sound Drawing XY replaces it: the active
 * selection opens Sound Drawing XY, every performance pad that opened a Sound Drawing preset opens its paired XY preset, automation cues that switched to a
 * Sound Drawing preset are removed (cues cannot target Sound Drawing XY presets), Sound Drawing presets are dropped and the engine's own
 * slices are discarded. Idempotent.
 */
export function retireSoundDrawingEngineState(persistedState: unknown): Record<string, unknown> {
  const source = isRecord(persistedState) ? persistedState : {}
  const state: Record<string, unknown> = { ...source }
  for (const key of RETIRED_SOUND_DRAWING_STATE_KEYS) delete state[key]

  const retiredPresetIds = new Set(RETIRED_SOUND_DRAWING_XY_REPLACEMENTS.keys())
  if (Array.isArray(state.reactPresets)) {
    for (const preset of state.reactPresets) {
      if (isRecord(preset) && preset.engine === 'oscilloscope' && typeof preset.id === 'string') retiredPresetIds.add(preset.id)
    }
  }
  const opensSoundDrawing = (value: Record<string, unknown>): boolean => {
    if (typeof value.presetId === 'string' && retiredPresetIds.has(value.presetId)) return true
    const destination = value.destination
    return isRecord(destination) && (
      destination.engineId === 'oscilloscope'
      || (typeof destination.presetId === 'string' && retiredPresetIds.has(destination.presetId))
    )
  }

  const defaultXyPresetId = DEFAULT_XY_SCOPE_SETTINGS.presetId ?? 'conversation'
  const xyPadFor = (pad: Record<string, unknown>) => {
    const legacyPresetId = typeof pad.presetId === 'string'
      ? pad.presetId
      : isRecord(pad.destination) && typeof pad.destination.presetId === 'string' ? pad.destination.presetId : null
    const xyPresetId = (legacyPresetId && RETIRED_SOUND_DRAWING_XY_REPLACEMENTS.get(legacyPresetId)) || defaultXyPresetId
    const destination: ReactEngineDestination = { schemaVersion: 1, engineId: 'xyScope', presetId: xyPresetId }
    return { ...pad, presetId: null, destination, label: getXyScopePreset(xyPresetId)?.name ?? 'Sound Drawing' }
  }

  if (Array.isArray(state.reactPresets)) {
    state.reactPresets = state.reactPresets.filter(preset => !(isRecord(preset) && typeof preset.id === 'string' && retiredPresetIds.has(preset.id)))
  }
  if (Array.isArray(state.performancePads)) {
    state.performancePads = state.performancePads.map(pad => isRecord(pad) && opensSoundDrawing(pad) ? xyPadFor(pad) : pad)
  }
  if (isRecord(state.presetAutomationCuesByTrackId)) {
    state.presetAutomationCuesByTrackId = Object.fromEntries(Object.entries(state.presetAutomationCuesByTrackId).map(([trackId, cues]) => [
      trackId,
      Array.isArray(cues) ? cues.filter(cue => !(isRecord(cue) && opensSoundDrawing(cue))) : cues,
    ]))
  }
  const activePresetId = typeof state.activeReactPresetId === 'string' ? state.activeReactPresetId : null
  if (state.activeReactEngineId === 'oscilloscope' || (activePresetId != null && retiredPresetIds.has(activePresetId))) {
    state.activeReactEngineId = 'xyScope'
    state.activeReactPresetId = null
  }
  return state
}

function normalizePendingCinemaLegacySelectionMigration(value: unknown): Cinema2LegacySelectionMigration | null {
  if (!isRecord(value)) return null
  return normalizeCinema2LegacySelectionMigration(value.legacyEngineId, value.legacySourceId)
}

function retireLegacyReactEngineState(
  input: Record<string, unknown>,
  originalSelection: Cinema2LegacySelectionMigration | null = null,
): Record<string, unknown> {
  const canvas = normalizeCanvasOrchestrationSettings(input.canvasOrchestrationSettings)
  const migratedWorkspace = migrateCinema2LegacyPoolSelection(normalizeCinema2WorkspaceDocument(input.cinema2Workspace), canvas.activeMediaPoolId)
  const workspace = input.canvasOrchestrationSettings === undefined
    ? migratedWorkspace
    : reconcileCinema2PoolReferences(migratedWorkspace, canvas.mediaPools)
  const selection = migrateLegacyReactSelectionToCinema2({
    workspace,
    engineId: input.activeReactEngineId,
    presetId: input.activeReactPresetId,
    pendingSelection: normalizePendingCinemaLegacySelectionMigration(input.pendingCinemaLegacySelectionMigration)
      ?? originalSelection,
  })
  const performancePads = Array.isArray(input.performancePads)
    ? migrateLegacyPerformancePadsToCinema2(
        input.performancePads as ReactPerformancePad[],
        resolveCinema2SourceForLegacyComposition,
      )
    : input.performancePads
  const presetAutomationCuesByTrackId = isRecord(input.presetAutomationCuesByTrackId)
    ? migrateLegacyPresetAutomationCuesToCinema2(
        input.presetAutomationCuesByTrackId as Record<string, ReactPresetAutomationCue[]>,
        resolveCinema2SourceForLegacyComposition,
      )
    : input.presetAutomationCuesByTrackId
  const manualTrackSectionsByTrackId = isRecord(input.manualTrackSectionsByTrackId)
    ? Object.fromEntries(Object.entries(input.manualTrackSectionsByTrackId).map(([trackId, sections]) => [
        trackId,
        Array.isArray(sections)
          ? migrateLegacyTrackSectionsToCinema2(sections as ReactTrackSection[], resolveCinema2SourceForLegacyComposition)
          : sections,
      ]))
    : input.manualTrackSectionsByTrackId
  const manualTrackSections = Array.isArray(input.manualTrackSections)
    ? migrateLegacyTrackSectionsToCinema2(
        input.manualTrackSections as ReactTrackSection[],
        resolveCinema2SourceForLegacyComposition,
      )
    : input.manualTrackSections
  const { pendingCinemaLegacySelectionMigration: _legacyPending, ...withoutPending } = input

  return {
    ...withoutPending,
    ...(selection.selectedLegacyEngine ? { activeReactEngineId: 'cinema2', activeReactPresetId: null } : {}),
    pendingCinemaLegacySelectionMigration: null,
    cinema2Workspace: selection.workspace,
    ...(performancePads !== undefined ? { performancePads } : {}),
    ...(presetAutomationCuesByTrackId !== undefined ? { presetAutomationCuesByTrackId } : {}),
    ...(manualTrackSectionsByTrackId !== undefined ? { manualTrackSectionsByTrackId } : {}),
    ...(manualTrackSections !== undefined ? { manualTrackSections } : {}),
  }
}

/**
 * Removes retired built-in preset definitions and every persisted reference
 * that could otherwise revive them after an upgrade or project import.
 */
export function sanitizeRetiredReactPresetState(persistedState: unknown): Record<string, unknown> {
  const sourceState = isRecord(persistedState) ? persistedState : {}
  const rawState: Record<string, unknown> = {
    ...sourceState,
    ...(sourceState.pixGridState !== undefined
      ? { pixGridState: sanitizeRetiredPixGridMarqueeState(sourceState.pixGridState) }
      : {}),
    ...(sourceState.pixGridActionCuesByTrackId !== undefined
      ? { pixGridActionCuesByTrackId: sanitizeRetiredPixGridMarqueeActionCueMap(sourceState.pixGridActionCuesByTrackId) }
      : {}),
  }
  const activePresetId = typeof rawState.activeReactPresetId === 'string'
    ? rawState.activeReactPresetId
    : null
  const replacementPresetId = replaceRetiredReactPresetId(activePresetId)
  const replacementPreset = replacementPresetId && replacementPresetId !== activePresetId
    ? DEFAULT_REACT_PRESETS.find(preset => preset.id === replacementPresetId) ?? null
    : null

  return {
    ...rawState,
    ...(Array.isArray(rawState.reactPresets)
      ? { reactPresets: removeRetiredReactPresets(rawState.reactPresets as ReactPreset[]) }
      : {}),
    ...(Array.isArray(rawState.performancePads)
      ? { performancePads: repairRetiredReactPresetPadAssignments(rawState.performancePads as ReactPerformancePad[]) }
      : {}),
    ...(rawState.presetAutomationCuesByTrackId !== undefined
      ? { presetAutomationCuesByTrackId: repairRetiredPresetAutomationCues(rawState.presetAutomationCuesByTrackId) }
      : {}),
    ...(rawState.cinematicConfigsByPresetId !== undefined
      ? { cinematicConfigsByPresetId: removeRetiredPresetRecordEntries(rawState.cinematicConfigsByPresetId, RETIRED_REACT_PRESET_IDS) }
      : {}),
    ...(rawState.cinematicSeedLocksByPresetId !== undefined
      ? { cinematicSeedLocksByPresetId: removeRetiredPresetRecordEntries(rawState.cinematicSeedLocksByPresetId, RETIRED_REACT_PRESET_IDS) }
      : {}),
    ...(replacementPreset
      ? {
          activeReactPresetId: replacementPreset.id,
          activeReactEngineId: replacementPreset.engine,
        }
      : {}),
  }
}

const VALID_REACT_ENGINE_IDS = new Set<ReactEngineId>(REACT_ENGINE_IDS)

const STANDALONE_REACT_ENGINE_IDS = new Set<ReactEngineId>(['canvas', 'canvasV2', 'cinema2', 'headliner', 'xyScope'])

function isStandaloneReactEngineId(engineId: ReactEngineId): boolean {
  return STANDALONE_REACT_ENGINE_IDS.has(engineId)
}

function finiteCanvasNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clampCanvasNumber(value: unknown, fallback: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, finiteCanvasNumber(value, fallback)))
}

function normalizeCanvasFitMode(value: unknown): CanvasFitMode {
  return value === 'cover' || value === 'stretch' || value === 'contain'
    ? value
    : DEFAULT_CANVAS_ENGINE_SETTINGS.fitMode
}

const CANVAS_TRIGGER_ON_VALUES = new Set<CanvasTriggerOn>([
  'manualOnly',
  'trackStart',
  'sectionChange',
  'drop',
  'every8Bars',
  'every16Bars',
])

const CANVAS_SECTION_TRIGGER_VALUES = new Set<CanvasSectionTriggerType>([
  'intro',
  'build',
  'drop',
  'breakdown',
  'outro',
])

function normalizeCanvasTriggerOn(value: unknown): CanvasTriggerOn {
  return typeof value === 'string' && CANVAS_TRIGGER_ON_VALUES.has(value as CanvasTriggerOn)
    ? value as CanvasTriggerOn
    : DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS.triggerOn
}

function normalizeCanvasSectionTriggerTypes(value: unknown): CanvasSectionTriggerType[] {
  const source = Array.isArray(value) ? value : DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS.sectionTriggerTypes
  const normalized = source.filter((section): section is CanvasSectionTriggerType => (
    typeof section === 'string' && CANVAS_SECTION_TRIGGER_VALUES.has(section as CanvasSectionTriggerType)
  ))
  return normalized.length > 0
    ? [...new Set(normalized)]
    : [...DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS.sectionTriggerTypes]
}

function normalizeCanvasVideoTimingSettings(value: unknown): CanvasVideoTimingSettings {
  if (!isRecord(value)) return { ...DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS }

  const clipStartSec = clampCanvasNumber(
    value.clipStartSec,
    DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS.clipStartSec,
    0,
    60 * 60 * 6,
  )
  const rawClipEndSec = clampCanvasNumber(
    value.clipEndSec,
    DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS.clipEndSec,
    0,
    60 * 60 * 6,
  )
  const clipEndSec = rawClipEndSec > 0 && rawClipEndSec <= clipStartSec
    ? Math.min(60 * 60 * 6, clipStartSec + 0.1)
    : rawClipEndSec

  return {
    clipStartSec,
    clipEndSec,
    loopClipRange: value.loopClipRange === true,
    restartOnDrop: value.restartOnDrop === true,
    restartOnSectionChange: value.restartOnSectionChange === true,
    restartOnManualPresetChange: value.restartOnManualPresetChange === true,
    triggerOn: normalizeCanvasTriggerOn(value.triggerOn),
    sectionTriggerTypes: normalizeCanvasSectionTriggerTypes(value.sectionTriggerTypes),
  }
}

function normalizeCanvasMediaTimingById(value: unknown): Record<string, CanvasVideoTimingSettings> {
  if (!isRecord(value)) return {}
  const normalized: Record<string, CanvasVideoTimingSettings> = {}
  Object.entries(value).forEach(([id, timing]) => {
    if (typeof id === 'string' && id.trim().length > 0) {
      normalized[id] = normalizeCanvasVideoTimingSettings(timing)
    }
  })
  return normalized
}

function uniqueCanvasMediaIds(ids: Array<string | null | undefined>): string[] {
  const seen = new Set<string>()
  const normalized: string[] = []
  ids.forEach(id => {
    if (typeof id !== 'string') return
    const trimmed = id.trim()
    if (!trimmed || seen.has(trimmed)) return
    seen.add(trimmed)
    normalized.push(trimmed)
  })
  return normalized
}

function revokeCanvasMediaObjectUrl(item: CanvasMediaItem): void {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return
  if (!item.objectUrl || !item.objectUrl.startsWith('blob:')) return
  URL.revokeObjectURL(item.objectUrl)
}

function revokeCanvasMediaObjectUrls(items: CanvasMediaItem[]): void {
  items.forEach(revokeCanvasMediaObjectUrl)
}

function isCanvasMediaItemRuntimeUsable(item: CanvasMediaItem): boolean {
  return (
    typeof item.id === 'string' && item.id.trim().length > 0 &&
    typeof item.name === 'string' && item.name.trim().length > 0 &&
    (item.type === 'video' || item.type === 'image' || item.type === 'svg') &&
    typeof item.objectUrl === 'string' && item.objectUrl.trim().length > 0
  )
}

function repairCanvasRuntimeState(state: ReactStoreState): Partial<ReactStoreState> {
  const unusableCanvasMediaItems = state.canvasMediaItems.filter(item => !isCanvasMediaItemRuntimeUsable(item))
  if (unusableCanvasMediaItems.length > 0) {
    revokeCanvasMediaObjectUrls(unusableCanvasMediaItems)
  }

  const canvasMediaItems = state.canvasMediaItems.filter(isCanvasMediaItemRuntimeUsable)
  const legacyIds = canvasMediaItems.map(item => item.id)
  const selectedCanvasMediaId = state.selectedCanvasMediaId
    ?? state.canvasEngineSettings.selectedMediaId
    ?? state.activeCanvasMediaId
    ?? canvasMediaItems[0]?.id
    ?? null
  const activeCanvasMediaId = state.activeCanvasMediaId ?? selectedCanvasMediaId
  const mediaIds = uniqueCanvasMediaIds([
    ...state.canvasEngineSettings.mediaIds,
    ...legacyIds,
    selectedCanvasMediaId,
    activeCanvasMediaId,
    state.canvasEngineSettings.manualMediaOverrideId,
  ])

  return {
    canvasMediaItems,
    canvasMediaTimingById: normalizeCanvasMediaTimingById(state.canvasMediaTimingById),
    selectedCanvasMediaId,
    activeCanvasMediaId,
    canvasEngineSettings: normalizeCanvasEngineSettings({
      ...state.canvasEngineSettings,
      selectedMediaId: activeCanvasMediaId,
      mediaIds,
    }),
  }
}

function normalizeCanvasEngineSettings(value: unknown): CanvasEngineSettings {
  if (!isRecord(value)) return { ...DEFAULT_CANVAS_ENGINE_SETTINGS }

  const rawMediaIds = Array.isArray(value.mediaIds)
    ? value.mediaIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : []
  const selectedMediaId = typeof value.selectedMediaId === 'string' && value.selectedMediaId.trim().length > 0
    ? value.selectedMediaId
    : null
  const manualMediaOverrideId = typeof value.manualMediaOverrideId === 'string' && value.manualMediaOverrideId.trim().length > 0
    ? value.manualMediaOverrideId
    : null
  const mediaIds = uniqueCanvasMediaIds([...rawMediaIds, selectedMediaId, manualMediaOverrideId])
  const supportedMediaKinds = Array.isArray(value.supportedMediaKinds)
    ? value.supportedMediaKinds.filter((kind): kind is CanvasEngineSettings['supportedMediaKinds'][number] => (
        kind === 'video' || kind === 'image' || kind === 'svg' || kind === 'visualAsset'
      ))
    : DEFAULT_CANVAS_ENGINE_SETTINGS.supportedMediaKinds

  return {
    selectedMediaId,
    mediaIds,
    uploadEnabled: false,
    autoSelectEnabled: value.autoSelectEnabled === true,
    manualMediaOverrideId,
    supportedMediaKinds: supportedMediaKinds.length > 0
      ? [...new Set(supportedMediaKinds)]
      : [...DEFAULT_CANVAS_ENGINE_SETTINGS.supportedMediaKinds],
    fitMode: normalizeCanvasFitMode(value.fitMode),
    scale: clampCanvasNumber(value.scale, DEFAULT_CANVAS_ENGINE_SETTINGS.scale, 0.1, 4),
    positionX: clampCanvasNumber(value.positionX, DEFAULT_CANVAS_ENGINE_SETTINGS.positionX, -100, 100),
    positionY: clampCanvasNumber(value.positionY, DEFAULT_CANVAS_ENGINE_SETTINGS.positionY, -100, 100),
    rotation: clampCanvasNumber(value.rotation, DEFAULT_CANVAS_ENGINE_SETTINGS.rotation, -180, 180),
    opacity: clampCanvasNumber(value.opacity, DEFAULT_CANVAS_ENGINE_SETTINGS.opacity, 0, 1),
    loopVideo: value.loopVideo === false ? false : DEFAULT_CANVAS_ENGINE_SETTINGS.loopVideo,
  }
}

function createCanvasEngineSettingsForPersistence(settings: CanvasEngineSettings): CanvasEngineSettings {
  return normalizeCanvasEngineSettings(settings)
}

const CANVAS_LAYER_ROLE_VALUES = new Set<CanvasLayerRole>([
  'background', 'hero', 'texture', 'foregroundAccent', 'mask', 'transition', 'feedback',
])
const CANVAS_ORCHESTRATION_LOCK_VALUES = new Set<CanvasOrchestrationLockKey>([
  'media', 'composition', 'layerRecruitment', 'transition', 'effectChain', 'motion', 'playback',
])
const CANVAS_POOL_AUTOMATION_TRIGGER_VALUES = new Set<CanvasPoolAutomationTrigger>(
  CANVAS_POOL_AUTOMATION_TRIGGER_OPTIONS.map(option => option.value),
)

function normalizeCanvasBooleanRecord<T extends string>(
  value: unknown,
  allowed: ReadonlySet<T>,
): Partial<Record<T, boolean>> {
  if (!isRecord(value)) return {}
  const normalized: Partial<Record<T, boolean>> = {}
  for (const [key, enabled] of Object.entries(value)) {
    if (allowed.has(key as T) && enabled === true) normalized[key as T] = true
  }
  return normalized
}

function normalizeCanvasMediaLocks(value: unknown): Partial<Record<CanvasLayerRole, string>> {
  if (!isRecord(value)) return {}
  const normalized: Partial<Record<CanvasLayerRole, string>> = {}
  for (const [role, mediaId] of Object.entries(value)) {
    if (CANVAS_LAYER_ROLE_VALUES.has(role as CanvasLayerRole) && typeof mediaId === 'string' && mediaId.trim()) {
      normalized[role as CanvasLayerRole] = mediaId.trim()
    }
  }
  return normalized
}

export function normalizeCanvasOrchestrationSettings(value: unknown): CanvasOrchestrationSettings {
  const source: Record<string, unknown> = isRecord(value)
    ? value
    : DEFAULT_CANVAS_ORCHESTRATION_SETTINGS as unknown as Record<string, unknown>
  const authoring = normalizeCanvasAuthoringState(source)
  const compositionPreference = source.compositionPreference === 'auto' || (
    typeof source.compositionPreference === 'string' && source.compositionPreference in CANVAS_COMPOSITION_TEMPLATES
  )
    ? source.compositionPreference as CanvasOrchestrationSettings['compositionPreference']
    : DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.compositionPreference
  return {
    enabled: source.enabled === true,
    autoRoleEnabled: source.autoRoleEnabled !== false,
    // `single` is an explicit runtime ownership mode, not merely the disabled
    // fallback. Make Active intentionally keeps orchestration enabled so the
    // user's Auto Performance preferences survive, while handing the current
    // visual to the direct renderer. Never coerce that explicit handoff back
    // to `performance` just because `enabled` remains true.
    renderMode: source.renderMode === 'single' || source.renderMode === 'layers' || source.renderMode === 'performance'
      ? source.renderMode
      : source.enabled === true
        ? 'performance'
        : 'single',
    authoredLayers: authoring.authoredLayers,
    primaryLayer: authoring.primaryLayer,
    mediaPools: authoring.mediaPools,
    activeMediaPoolId: authoring.activeMediaPoolId,
    mediaPoolIds: authoring.mediaPoolIds,
    poolAutomationEnabled: source.poolAutomationEnabled === true,
    poolAutomationTrigger: typeof source.poolAutomationTrigger === 'string'
      && CANVAS_POOL_AUTOMATION_TRIGGER_VALUES.has(source.poolAutomationTrigger as CanvasPoolAutomationTrigger)
      ? source.poolAutomationTrigger as CanvasPoolAutomationTrigger
      : DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.poolAutomationTrigger,
    poolAutomationTransitionId: typeof source.poolAutomationTransitionId === 'string'
      && source.poolAutomationTransitionId in CANVAS_TRANSITIONS
      ? source.poolAutomationTransitionId as CanvasTransitionId
      : DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.poolAutomationTransitionId,
    mediaRolesById: normalizeCanvasMediaRoleMap(source.mediaRolesById),
    mediaLocksByLayer: normalizeCanvasMediaLocks(source.mediaLocksByLayer),
    layerLocks: normalizeCanvasBooleanRecord(source.layerLocks, CANVAS_LAYER_ROLE_VALUES),
    globalLocks: normalizeCanvasBooleanRecord(source.globalLocks, CANVAS_ORCHESTRATION_LOCK_VALUES),
    complexity: clampCanvasNumber(source.complexity, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.complexity, 0, 1),
    transitionDensity: clampCanvasNumber(source.transitionDensity, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.transitionDensity, 0, 1),
    effectIntensity: clampCanvasNumber(source.effectIntensity, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.effectIntensity, 0, 1),
    motionIntensity: clampCanvasNumber(source.motionIntensity, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.motionIntensity, 0, 1),
    cutDensity: clampCanvasNumber(source.cutDensity, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.cutDensity, 0, 1),
    compositionPreference,
    poolRevision: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(finiteCanvasNumber(source.poolRevision, 0)))),
    programId: typeof source.programId === 'string' && CANVAS_PERFORMANCE_SHOW_IDS.includes(source.programId as typeof CANVAS_PERFORMANCE_SHOW_IDS[number])
      ? source.programId as typeof CANVAS_PERFORMANCE_SHOW_IDS[number]
      : DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.programId,
    fracturesShowOverrides: normalizeCanvasFracturesOverrideProfile(source.fracturesShowOverrides),
  }
}

function createCanvasOrchestrationSettingsForPersistence(
  value: unknown,
): Omit<CanvasOrchestrationSettings, 'mediaPoolIds'> {
  const { mediaPoolIds: _derivedCompatibilityIds, ...canonical } = normalizeCanvasOrchestrationSettings(value)
  void _derivedCompatibilityIds
  return canonical
}

function createCanvasAuthoringIdentity(prefix: 'layer' | 'pool' | 'text'): string {
  const randomUuid = globalThis.crypto?.randomUUID?.()
  if (randomUuid) return `canvas-${prefix}-${randomUuid}`
  return `canvas-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function createDetachedCanvasPrimaryLayer(mediaId: string): CanvasAuthoredLayer {
  return {
    id: createCanvasAuthoringIdentity('layer'),
    mediaId,
    effects: [],
    order: 0,
    enabled: true,
    solo: false,
    ownership: 'manual',
    pinned: true,
  }
}

function retargetCanvasPrimaryLayerForMedia(
  settings: CanvasOrchestrationSettings,
  mediaId: string | null,
) {
  return retargetCanvasPrimaryLayerState(
    settings.authoredLayers,
    settings.primaryLayer,
    mediaId,
    createDetachedCanvasPrimaryLayer,
  )
}


function canvasLayerEngineOverrideFailureMessage(code: CanvasLayerMutationFailureCode): string {
  switch (code) {
    case 'layer-scope-unavailable':
      return 'CANVAS needs at least two enabled layers before an individual layer can have its own Engine overrides.'
    default:
      return 'That CANVAS layer is no longer available.'
  }
}

function normalizeCanvasPresetId(value: unknown): CanvasPresetId {
  return typeof value === 'string' && value in CANVAS_PRESET_BY_ID
    ? value as CanvasPresetId
    : DEFAULT_CANVAS_PRESET_ID
}


function normalizeCanvasPresetColorMode(value: unknown): CanvasPresetColorMode {
  return value === 'palette' || value === 'audioReactive' || value === 'original'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.particleColorMode
}

function normalizeCanvasParticleQuality(value: unknown): CanvasParticleQuality {
  return value === 'low' || value === 'balanced' || value === 'high'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.particleQuality
}

function normalizeCanvasLaserImageEffect(value: unknown): CanvasLaserImageEffect {
  return value === 'none'
    || value === 'cubeA'
    || value === 'flipB'
    || value === 'spin3d'
    || value === 'twistB'
    || value === 'rubber'
    || value === 'stripe'
    || value === 'vignette'
    || value === 'warpDiamond'
    || value === 'warpSquare'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.laserImageEffect
}

function normalizeCanvasLaserColorEffect(value: unknown): CanvasLaserColorEffect {
  return value === 'source'
    || value === 'beatSaturateA'
    || value === 'beatSaturateB'
    || value === 'colorBlobsA'
    || value === 'colorBlobsB'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.laserColorEffect
}

function normalizeCanvasFractureMode(value: unknown): CanvasFractureMode {
  return value === 'rectangles' || value === 'horizontalSlices' || value === 'verticalSlices' || value === 'angledQuads' || value === 'mixed'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureMode
}

function normalizeCanvasFractureAnchorMode(value: unknown): CanvasFractureAnchorMode {
  return value === 'reactive' || value === 'fadeWithMusic' || value === 'fullyFragmented' || value === 'alwaysVisible'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureAnchorMode
}

function normalizeCanvasFracturePlacementMode(value: unknown): CanvasFracturePlacementMode {
  if (value === 'balanced' || value === 'offscreenSpill' || value === 'heavyOverlap' || value === 'anchorCover' || value === 'repeatedCrops' || value === 'mirrorFlip' || value === 'randomMix') {
    return value
  }
  // Lazy migration for the Stage 1 placement identifiers.
  if (value === 'editorialGrid') return 'balanced'
  if (value === 'centerBurst') return 'anchorCover'
  if (value === 'layeredScatter') return 'offscreenSpill'
  return DEFAULT_CANVAS_PRESET_SETTINGS.fracturePlacementMode
}

function normalizeCanvasFractureTransitionMode(value: unknown): CanvasFractureTransitionMode {
  return value === 'hardGlitchCut' || value === 'zoomInOut' || value === 'staggeredAssembly'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureTransitionMode
}

function normalizeCanvasFractureColorSourceMode(value: unknown): CanvasFractureColorSourceMode {
  return value === 'brandKit' || value === 'manualOverride' || value === 'imageSampled'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureColorSourceMode
}

function normalizeCanvasFractureQuality(value: unknown): CanvasFractureQualityMode {
  return value === 'auto' || value === 'low' || value === 'balanced' || value === 'high' || value === 'ultra'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureQuality
}

function normalizeCanvasFractureLumaMode(value: unknown): CanvasFractureLumaMode {
  return value === 'shadows' || value === 'band' || value === 'highlights'
    ? value
    : DEFAULT_CANVAS_PRESET_SETTINGS.fractureLumaMode
}

function normalizeCanvasFractureInterval(value: unknown, fallback: CanvasFractureQuantizeInterval): CanvasFractureQuantizeInterval {
  return value === 'manualOnly' || value === 'beat' || value === 'bar' || value === '2bars' || value === '4bars' || value === '8bars' || value === '16bars' || value === 'section'
    ? value
    : fallback
}

function normalizeCanvasFractureManualAction(value: unknown): CanvasFractureManualAction {
  return value === 'refracture' || value === 'shuffleLayout' || value === 'returnToAnchor' || value === 'releaseFreeze' || value === 'none'
    ? value
    : 'none'
}

function normalizeCanvasHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())
    ? value.trim().toUpperCase()
    : fallback
}

function normalizeCanvasFractureRoleWeights(value: unknown): Record<CanvasFractureEffectRole, number> {
  const source = isRecord(value) ? value : DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights
  const legacy = 'anchor' in source || 'primary' in source || 'support' in source || 'accent' in source || 'echo' in source
  if (legacy) {
    return {
      clean: clampCanvasNumber(source.anchor, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.clean, 0, 1),
      glow: clampCanvasNumber(source.primary, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.glow, 0, 1),
      outline: clampCanvasNumber(source.support, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.outline, 0, 1),
      glitch: clampCanvasNumber(source.accent, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.glitch, 0, 1),
      luma: clampCanvasNumber(source.support, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.luma, 0, 1) * 0.5,
      displacement: clampCanvasNumber(source.echo, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.displacement, 0, 1),
      texture: clampCanvasNumber(source.echo, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.texture, 0, 1),
    }
  }
  return {
    clean: clampCanvasNumber(source.clean, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.clean, 0, 1),
    glow: clampCanvasNumber(source.glow, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.glow, 0, 1),
    outline: clampCanvasNumber(source.outline, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.outline, 0, 1),
    glitch: clampCanvasNumber(source.glitch, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.glitch, 0, 1),
    luma: clampCanvasNumber(source.luma, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.luma, 0, 1),
    displacement: clampCanvasNumber(source.displacement, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.displacement, 0, 1),
    texture: clampCanvasNumber(source.texture, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectRoleWeights.texture, 0, 1),
  }
}

export function normalizeCanvasPresetSettings(value: unknown): CanvasPresetSettings {
  const source = isRecord(value) ? value : DEFAULT_CANVAS_PRESET_SETTINGS
  const trailAmount = clampCanvasNumber(
    source.trailAmount ?? source.motionTrailAmount ?? source.trailLength,
    DEFAULT_CANVAS_PRESET_SETTINGS.trailAmount,
    0,
    1,
  )
  const motionAmount = clampCanvasNumber(
    source.motionAmount ?? source.motionTrailAmount,
    DEFAULT_CANVAS_PRESET_SETTINGS.motionAmount,
    0,
    1,
  )
  const particleDensity = clampCanvasNumber(
    source.particleDensity ?? source.particleAmount,
    DEFAULT_CANVAS_PRESET_SETTINGS.particleDensity,
    0,
    1,
  )
  const bassReactivity = clampCanvasNumber(
    source.bassReactivity ?? source.bassBurst,
    DEFAULT_CANVAS_PRESET_SETTINGS.bassReactivity,
    0,
    1,
  )
  const turbulence = clampCanvasNumber(
    source.turbulence ?? source.dissolveAmount,
    DEFAULT_CANVAS_PRESET_SETTINGS.turbulence,
    0,
    1,
  )

  const sourceSchemaVersion = Math.max(1, Math.floor(finiteCanvasNumber(source.schemaVersion, 1)))
  const sourceMixMode = sourceSchemaVersion >= 2
    ? source.sourceMixMode === 'legacyComposite' ? 'legacyComposite' : 'dryOnly'
    : 'legacyComposite'
  const drySourceMix = clampCanvasNumber(
    sourceSchemaVersion >= 2
      ? source.drySourceMix ?? source.sourceVisibility
      : source.sourceVisibility ?? source.drySourceMix,
    DEFAULT_CANVAS_PRESET_SETTINGS.drySourceMix,
    0,
    1,
  )

  return {
    schemaVersion: CANVAS_PRESET_SETTINGS_SCHEMA_VERSION,
    sourceMixMode,
    drySourceMix,
    sourceVisibility: drySourceMix,
    intensity: clampCanvasNumber(source.intensity, DEFAULT_CANVAS_PRESET_SETTINGS.intensity, 0, 1),
    bassReactivity,
    beatPulse: clampCanvasNumber(source.beatPulse, DEFAULT_CANVAS_PRESET_SETTINGS.beatPulse, 0, 1),
    glow: clampCanvasNumber(source.glow, DEFAULT_CANVAS_PRESET_SETTINGS.glow, 0, 1),
    trailAmount,
    rgbSplit: clampCanvasNumber(source.rgbSplit ?? source.glitchAmount, DEFAULT_CANVAS_PRESET_SETTINGS.rgbSplit, 0, 1),
    glitchAmount: clampCanvasNumber(source.glitchAmount, DEFAULT_CANVAS_PRESET_SETTINGS.glitchAmount, 0, 1),
    stutterRate: clampCanvasNumber(source.stutterRate, DEFAULT_CANVAS_PRESET_SETTINGS.stutterRate, 0, 12),
    lumaThreshold: clampCanvasNumber(source.lumaThreshold, DEFAULT_CANVAS_PRESET_SETTINGS.lumaThreshold, 0, 1),
    motionAmount,
    turbulence,
    particleDensity,
    particleSize: clampCanvasNumber(source.particleSize, DEFAULT_CANVAS_PRESET_SETTINGS.particleSize, 0.35, 8),
    particleColorMode: normalizeCanvasPresetColorMode(source.particleColorMode),
    particleQuality: normalizeCanvasParticleQuality(source.particleQuality),
    particleBpmSync: source.particleBpmSync === true,
    laserImageEffect: normalizeCanvasLaserImageEffect(source.laserImageEffect),
    laserColorEffect: normalizeCanvasLaserColorEffect(source.laserColorEffect),
    laserSpeed: clampCanvasNumber(source.laserSpeed, DEFAULT_CANVAS_PRESET_SETTINGS.laserSpeed, 0, 4),
    laserWarpAmount: clampCanvasNumber(source.laserWarpAmount, DEFAULT_CANVAS_PRESET_SETTINGS.laserWarpAmount, 0, 1),
    laserPerspective: clampCanvasNumber(source.laserPerspective, DEFAULT_CANVAS_PRESET_SETTINGS.laserPerspective, 0, 1),
    laserColorAmount: clampCanvasNumber(source.laserColorAmount, DEFAULT_CANVAS_PRESET_SETTINGS.laserColorAmount, 0, 1),
    laserBloom: clampCanvasNumber(source.laserBloom, DEFAULT_CANVAS_PRESET_SETTINGS.laserBloom, 0, 1),
    laserBpmSync: source.laserBpmSync == null ? DEFAULT_CANVAS_PRESET_SETTINGS.laserBpmSync : source.laserBpmSync === true,
    laserize: clampCanvasNumber(source.laserize, DEFAULT_CANVAS_PRESET_SETTINGS.laserize, 0, 1),
    fractureIntensity: clampCanvasNumber(source.fractureIntensity, DEFAULT_CANVAS_PRESET_SETTINGS.fractureIntensity, 0, 1),
    fractureMode: normalizeCanvasFractureMode(source.fractureMode),
    fractureAnchorMode: normalizeCanvasFractureAnchorMode(source.fractureAnchorMode),
    fractureFocusProtection: clampCanvasNumber(source.fractureFocusProtection, DEFAULT_CANVAS_PRESET_SETTINGS.fractureFocusProtection, 0, 1),
    fractureFocusX: clampCanvasNumber(source.fractureFocusX, DEFAULT_CANVAS_PRESET_SETTINGS.fractureFocusX, 0, 1),
    fractureFocusY: clampCanvasNumber(source.fractureFocusY, DEFAULT_CANVAS_PRESET_SETTINGS.fractureFocusY, 0, 1),
    fractureComposition: clampCanvasNumber(source.fractureComposition, DEFAULT_CANVAS_PRESET_SETTINGS.fractureComposition, 0, 1),
    fracturePlacementMode: normalizeCanvasFracturePlacementMode(source.fracturePlacementMode),
    fractureTopologyInterval: normalizeCanvasFractureInterval(
      source.fractureTopologyInterval,
      DEFAULT_CANVAS_PRESET_SETTINGS.fractureTopologyInterval,
    ),
    fractureLayoutInterval: normalizeCanvasFractureInterval(
      source.fractureLayoutInterval,
      DEFAULT_CANVAS_PRESET_SETTINGS.fractureLayoutInterval,
    ),
    fractureVariationSeed: Math.max(0, Math.min(999999, Math.floor(finiteCanvasNumber(
      source.fractureVariationSeed,
      DEFAULT_CANVAS_PRESET_SETTINGS.fractureVariationSeed,
    )))),
    fractureQuality: normalizeCanvasFractureQuality(source.fractureQuality),
    fractureMotionAmount: clampCanvasNumber(source.fractureMotionAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureMotionAmount, 0, 1),
    fractureTransitionMode: normalizeCanvasFractureTransitionMode(source.fractureTransitionMode),
    fractureTransitionSpeed: clampCanvasNumber(source.fractureTransitionSpeed, DEFAULT_CANVAS_PRESET_SETTINGS.fractureTransitionSpeed, 0, 1),
    fractureBpmSync: source.fractureBpmSync == null ? DEFAULT_CANVAS_PRESET_SETTINGS.fractureBpmSync : source.fractureBpmSync === true,
    fractureStaggerAmount: clampCanvasNumber(source.fractureStaggerAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureStaggerAmount, 0, 1),
    fractureZoomAmount: clampCanvasNumber(source.fractureZoomAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureZoomAmount, 0, 1),
    fractureFreezeLayout: sourceSchemaVersion >= 4 && source.fractureFreezeLayout === true,
    fractureFreezePositionSec: sourceSchemaVersion >= 4
      ? Math.max(0, finiteCanvasNumber(source.fractureFreezePositionSec, 0))
      : 0,
    fractureReturnToAnchor: sourceSchemaVersion >= 4 && source.fractureReturnToAnchor === true,
    fractureLastManualAction: sourceSchemaVersion >= 4 ? normalizeCanvasFractureManualAction(source.fractureLastManualAction) : 'none',
    fractureManualTransitionPositionSec: sourceSchemaVersion >= 4
      ? Math.max(0, finiteCanvasNumber(source.fractureManualTransitionPositionSec, 0))
      : 0,
    fractureTopologyRevision: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(finiteCanvasNumber(source.fractureTopologyRevision, 0)))),
    fractureLayoutRevision: Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(finiteCanvasNumber(source.fractureLayoutRevision, 0)))),
    fractureEffectsIntensity: clampCanvasNumber(source.fractureEffectsIntensity, DEFAULT_CANVAS_PRESET_SETTINGS.fractureEffectsIntensity, 0, 1),
    fractureGlowAmount: clampCanvasNumber(source.fractureGlowAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureGlowAmount, 0, 1),
    fractureOutlineAmount: clampCanvasNumber(source.fractureOutlineAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureOutlineAmount, 0, 1),
    fractureOutlineThickness: clampCanvasNumber(source.fractureOutlineThickness, DEFAULT_CANVAS_PRESET_SETTINGS.fractureOutlineThickness, 0, 1),
    fractureRgbSplitAmount: clampCanvasNumber(source.fractureRgbSplitAmount ?? source.fractureGlitchAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureRgbSplitAmount, 0, 1),
    fractureLumaMode: normalizeCanvasFractureLumaMode(source.fractureLumaMode),
    fractureLumaThreshold: clampCanvasNumber(source.fractureLumaThreshold ?? source.lumaThreshold, DEFAULT_CANVAS_PRESET_SETTINGS.fractureLumaThreshold, 0, 1),
    fractureSliceDisplacementAmount: clampCanvasNumber(source.fractureSliceDisplacementAmount ?? source.fractureGlitchAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureSliceDisplacementAmount, 0, 1),
    fracturePixelationAmount: clampCanvasNumber(source.fracturePixelationAmount ?? source.fractureTextureAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fracturePixelationAmount, 0, 1),
    fractureScanlineAmount: clampCanvasNumber(source.fractureScanlineAmount ?? source.fractureTextureAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureScanlineAmount, 0, 1),
    fractureNoiseAmount: clampCanvasNumber(source.fractureNoiseAmount ?? source.fractureTextureAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureNoiseAmount, 0, 1),
    fractureGlitchAmount: clampCanvasNumber(source.fractureGlitchAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureGlitchAmount, 0, 1),
    fractureTextureAmount: clampCanvasNumber(source.fractureTextureAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureTextureAmount, 0, 1),
    fractureTrailsAmount: clampCanvasNumber(source.fractureTrailsAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureTrailsAmount, 0, 1),
    fractureDepthAmount: clampCanvasNumber(source.fractureDepthAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureDepthAmount, 0, 1),
    fractureDuplicationAmount: clampCanvasNumber(source.fractureDuplicationAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureDuplicationAmount, 0, 1),
    fractureColorTreatmentAmount: clampCanvasNumber(source.fractureColorTreatmentAmount, DEFAULT_CANVAS_PRESET_SETTINGS.fractureColorTreatmentAmount, 0, 1),
    fractureEffectRoleWeights: normalizeCanvasFractureRoleWeights(source.fractureEffectRoleWeights),
    fractureColorSourceMode: normalizeCanvasFractureColorSourceMode(source.fractureColorSourceMode),
    fractureManualPrimaryColor: normalizeCanvasHexColor(
      source.fractureManualPrimaryColor,
      DEFAULT_CANVAS_PRESET_SETTINGS.fractureManualPrimaryColor,
    ),
    fractureManualSupportingColor: normalizeCanvasHexColor(
      source.fractureManualSupportingColor,
      DEFAULT_CANVAS_PRESET_SETTINGS.fractureManualSupportingColor,
    ),
    fractureAudioResponse: clampCanvasNumber(source.fractureAudioResponse, DEFAULT_CANVAS_PRESET_SETTINGS.fractureAudioResponse, 0, 1),
    fractureBassMotion: clampCanvasNumber(source.fractureBassMotion, DEFAULT_CANVAS_PRESET_SETTINGS.fractureBassMotion, 0, 1),
    fractureTransientGlitch: clampCanvasNumber(source.fractureTransientGlitch, DEFAULT_CANVAS_PRESET_SETTINGS.fractureTransientGlitch, 0, 1),
    fractureStructuralResponse: clampCanvasNumber(source.fractureStructuralResponse, DEFAULT_CANVAS_PRESET_SETTINGS.fractureStructuralResponse, 0, 1),
    cutbank: normalizeCanvasCutbankSettings(source.cutbank),
    mutagen: normalizeCanvasMutagenSettings(source.mutagen),
    dataBleed: normalizeCanvasDataBleedSettings(source.dataBleed),
    phaseDrag: normalizeCanvasPhaseDragSettings(source.phaseDrag),
    cellular: normalizeCanvasCellularSettings(source.cellular),
    terminal: normalizeCanvasTerminalSettings(source.terminal),
    fluidity: normalizeCanvasFluiditySettings(source.fluidity),
    inflate: normalizeCanvasInflateSettings(source.inflate),
    membrane: normalizeCanvasMembraneSettings(source.membrane),
    inlay: normalizeCanvasInlaySettings(source.inlay),
    strata: normalizeCanvasStrataSettings(source.strata),
    erode: normalizeCanvasErodeSettings(source.erode),
    rift: normalizeCanvasRiftSettings(source.rift),
    contour: normalizeCanvasContourSettings(source.contour),
    morph: normalizeCanvasMorphSettings(source.morph),
    singularity: normalizeCanvasSingularitySettings(source.singularity),
    divinity: normalizeCanvasDivinitySettings(source.divinity),
    vhs: normalizeCanvasVhsSettings(source.vhs),
    infiniForm: normalizeCanvasInfiniFormSettings(source.infiniForm),
    shiftgrid: normalizeCanvasShiftgridSettings(source.shiftgrid),
    motionTrailAmount: trailAmount,
    particleAmount: particleDensity,
    dissolveAmount: turbulence,
    trailLength: trailAmount,
    bassBurst: bassReactivity,
  }
}

function normalizeCanvasPresetOverride(value: unknown, presetId: CanvasPresetId): CanvasPresetOverrideState | null {
  if (!isRecord(value)) return DEFAULT_CANVAS_PRESET_OVERRIDE_STATE
  const rawPresetId = typeof value.presetId === 'string' && value.presetId in CANVAS_PRESET_BY_ID
    ? value.presetId as CanvasPresetId
    : presetId
  const source = value.source === 'auto' ? 'auto' : 'manual'
  return {
    source,
    presetId: rawPresetId,
    label: typeof value.label === 'string' && value.label.trim().length > 0
      ? value.label
      : (source === 'auto' ? 'Auto-selected scene' : 'User-selected scene'),
  }
}

export interface RepairedReactSelection {
  activeReactPresetId: string | null
  activeReactEngineId: ReactEngineId
}

/**
 * Repairs an engine/preset pair without mutating any unrelated state.
 *
 * The engine is authoritative when it is valid because the ENGINE tab is the
 * user's top-level selection. Sound Drawing may intentionally run without a
 * preset so its manual Classic Scope, Built-in Shape, Text, or SVG source owns
 * the stage. CANVAS and Cinema are standalone shells. Other
 * preset-backed engines receive a preset from the same family.
 * When the engine itself is invalid, a valid preset may recover it; otherwise
 * the explicit startup pair is used.
 */
export function repairReactEnginePresetSelection(
  activeReactPresetId: unknown,
  activeReactEngineId: unknown,
  presets: ReactPreset[] = DEFAULT_REACT_PRESETS,
): RepairedReactSelection {
  const presetId = replaceRetiredReactPresetId(activeReactPresetId)
  const selectedPreset = presetId
    ? presets.find(p => p.id === presetId && isSelectableReactEngineId(p.engine)) ?? null
    : null
  const engineIsValid = typeof activeReactEngineId === 'string' &&
    VALID_REACT_ENGINE_IDS.has(activeReactEngineId as ReactEngineId)

  if (!engineIsValid) {
    if (selectedPreset && isSelectableReactEngineId(selectedPreset.engine)) {
      return {
        activeReactPresetId: selectedPreset.id,
        activeReactEngineId: selectedPreset.engine,
      }
    }
    return {
      activeReactPresetId: INITIAL_PRESET_ID,
      activeReactEngineId: INITIAL_ENGINE_ID,
    }
  }

  const engineId = activeReactEngineId as ReactEngineId
  if (isStandaloneReactEngineId(engineId)) {
    return { activeReactPresetId: null, activeReactEngineId: engineId }
  }

  if (selectedPreset?.engine === engineId) {
    return { activeReactPresetId: selectedPreset.id, activeReactEngineId: engineId }
  }

  const compatiblePreset = presets.find(p => p.engine === engineId && isSelectableReactEngineId(p.engine))
  if (compatiblePreset) {
    return { activeReactPresetId: compatiblePreset.id, activeReactEngineId: engineId }
  }

  return {
    activeReactPresetId: INITIAL_PRESET_ID,
    activeReactEngineId: INITIAL_ENGINE_ID,
  }
}

function mergeCollectionsById<T extends { id: string }>(
  current: T[],
  persisted: T[] | undefined,
): T[] {
  if (!Array.isArray(persisted)) return current
  const persistedById = new Map(persisted.map(item => [item.id, item]))
  const merged = current.map(item => persistedById.get(item.id) ?? item)
  const currentIds = new Set(current.map(item => item.id))
  for (const item of persisted) {
    if (!currentIds.has(item.id)) merged.push(item)
  }
  return merged
}


function mergeReactPresetCollection(
  current: ReactPreset[],
  persisted: ReactPreset[] | undefined,
): ReactPreset[] {
  const merged = mergeCollectionsById(current, persisted)
  return merged.map((preset) => (
    preset.engine === 'pixGrid' && PIX_GRID_PRESET_BY_ID.has(preset.id)
      ? PIX_GRID_PRESET_BY_ID.get(preset.id)!
      : preset
  ))
}


export function normalizeCinematicPresetConfiguration(preset: ReactPreset): ReactPreset {
  if (preset.engine !== 'cinematicPortal') return preset

  const legacyPreset = preset as ReactPreset & {
    portalSettings?: unknown
    cinematicSettings?: unknown
  }
  const legacyValues: Record<string, unknown> = {
    params: { ...preset.params },
    renderSettings: preset.renderSettings ? { ...preset.renderSettings } : {},
  }
  if (legacyPreset.portalSettings !== undefined) legacyValues.portalSettings = legacyPreset.portalSettings
  if (legacyPreset.cinematicSettings !== undefined) legacyValues.cinematicSettings = legacyPreset.cinematicSettings

  const rawConfig = preset.cinematicConfig ?? legacyPreset.cinematicSettings ?? legacyPreset.portalSettings
  const rawRecord = rawConfig && typeof rawConfig === 'object' && !Array.isArray(rawConfig)
    ? rawConfig as Record<string, unknown>
    : null
  const isWorldConfig = rawRecord != null && [
    'schemaVersion', 'worldMode', 'world', 'worldSettings', 'qualityTier', 'cameraRig', 'cameraMode',
  ].some(key => key in rawRecord)
  const legacyControls = rawRecord && !isWorldConfig
    ? { ...preset.params, ...preset.renderSettings, ...rawRecord }
    : { ...preset.params, ...preset.renderSettings }
  const migratedLegacyConfig = createLegacyPortalCinematicConfig(legacyControls, legacyValues)

  return {
    ...preset,
    cinematicConfig: rawConfig === undefined || !isWorldConfig
      ? migratedLegacyConfig
      : normalizeCinematicWorldConfig(rawConfig, legacyValues),
  }
}

export function normalizeReactPresetWorkspaceConfiguration(preset: ReactPreset): ReactPreset {
  if (preset.engine !== 'pixGrid') return preset
  return {
    ...preset,
    pixGridSettings: normalizePixGridPresetSettings(preset.pixGridSettings) ?? { pattern: 'bassBeacon' },
  }
}

export function normalizeCinematicPresetCollection(presets: ReactPreset[]): ReactPreset[] {
  return presets.map(preset => normalizeReactPresetWorkspaceConfiguration(
    normalizeCinematicPresetConfiguration(preset),
  ))
}

// ── Exported migration function (for testing) ─────────────────────────────────
export function migrateReactStore(persistedState: unknown, version: number): Record<string, unknown> {
  // Retire Sound Drawing first, so older numbered steps never see (and reset) its selection.
  const rawState = sanitizeRetiredLaserDmxState(retireSoundDrawingEngineState(persistedState ?? {}))
  const normalizedOriginalPresetId = replaceRetiredReactPresetId(rawState.activeReactPresetId)
  const originalPreset = normalizedOriginalPresetId
    ? DEFAULT_REACT_PRESETS.find(preset => preset.id === normalizedOriginalPresetId) ?? null
    : null
  const originalLegacySelection = originalPreset && isSelectableReactEngineId(originalPreset.engine)
    ? null
    : normalizeCinema2LegacySelectionMigration(
        rawState.activeReactEngineId,
        rawState.activeReactPresetId,
      )
  let state: Record<string, unknown> = {
    ...rawState,
    ...(rawState.pixGridState !== undefined
      ? { pixGridState: sanitizeRetiredPixGridMarqueeState(rawState.pixGridState) }
      : {}),
    ...(rawState.pixGridActionCuesByTrackId !== undefined
      ? { pixGridActionCuesByTrackId: sanitizeRetiredPixGridMarqueeActionCueMap(rawState.pixGridActionCuesByTrackId) }
      : {}),
  }
  if (version < 5) {
    const legacy = (state as Record<string, unknown>).manualTrackSections as ReactTrackSection[] | undefined
    if (Array.isArray(legacy) && legacy.length > 0) {
      state = { ...state, manualTrackSectionsByTrackId: { _legacy: legacy } }
    } else {
      state = { ...state, manualTrackSectionsByTrackId: (state as Record<string, unknown>).manualTrackSectionsByTrackId ?? {} }
    }
    const { manualTrackSections: _mts, ...rest } = state as Record<string, unknown>
    void _mts
    state = rest
  }
  if (version < 9) {
    state = {
      ...state,
      selectedSectionByTrackId:     {},
      suppressedAutoSectionsByTrackId: {},
    }
  }
  if (version < 10) {
    const existing = state.presetAutomationCuesByTrackId
    // Initialize only when the field is absent or corrupted; never overwrite a valid map.
    if (existing === null || existing === undefined || typeof existing !== 'object' || Array.isArray(existing)) {
      state = { ...state, presetAutomationCuesByTrackId: {} }
    }
  }
  if (version < 11) {
    // Font assets are no longer stored in localStorage — binary data (rawFontDataBase64)
    // must not survive in persisted state. Discard any legacy entry that carries it.
    // Cloud metadata is fetched fresh via loadOscillatorFonts() on every session start.
    const fonts = state.oscillatorFontAssets
    if (Array.isArray(fonts)) {
      state = {
        ...state,
        oscillatorFontAssets: (fonts as unknown[]).filter(
          (f) => typeof f === 'object' && f !== null && !('rawFontDataBase64' in (f as object))
        ),
      }
    }
  }
  if (version < 19) {
    // Legacy Shader Pads active-selection migration.
    // The five Shader Pads presets have been removed from DEFAULT_REACT_PRESETS and
    // the shaderPads engine is no longer selectable in the UI.
    const persistedPresetId = state.activeReactPresetId as string | null | undefined
    const persistedEngineId = state.activeReactEngineId as string | undefined

    if (persistedPresetId != null && LEGACY_SHADER_PRESET_IDS.has(persistedPresetId)) {
      // Case A: active preset ID is one of the five removed legacy presets.
      state = { ...state, activeReactPresetId: INITIAL_PRESET_ID, activeReactEngineId: INITIAL_ENGINE_ID }
    } else {
      const validPreset = persistedPresetId != null
        ? DEFAULT_REACT_PRESETS.find(p => p.id === persistedPresetId)
        : undefined

      if (!validPreset) {
        if (persistedEngineId === 'shaderPads') {
          // Case B: engine is shaderPads and there is no valid active preset.
          state = { ...state, activeReactPresetId: INITIAL_PRESET_ID, activeReactEngineId: INITIAL_ENGINE_ID }
        }
        // Case D (non-shader engine, no preset): leave untouched.
      } else if (validPreset.engine !== 'shaderPads' && persistedEngineId === 'shaderPads') {
        // Case C: valid non-Shader preset but stale shaderPads engine ID — repair engine only.
        state = { ...state, activeReactEngineId: validPreset.engine }
      }
      // Case D: valid state for a non-Shader engine — no changes.
    }
  }
  if (version < 20) {
    const repaired = repairReactEnginePresetSelection(
      state.activeReactPresetId,
      state.activeReactEngineId,
      DEFAULT_REACT_PRESETS,
    )
    state = { ...state, ...repaired }
  }
  if (version < 21) {
    state = {
      ...state,
      reactPresets: Array.isArray(state.reactPresets) ? state.reactPresets : DEFAULT_REACT_PRESETS,
      performancePads: Array.isArray(state.performancePads) ? state.performancePads : DEFAULT_PERFORMANCE_PADS,
    }
  }
  if (version < 22) {
    // Remove legacy global palette state and decorative preset fields that no
    // renderer consumed. Old snapshots remain otherwise compatible.
    const { reactColorPalette: _legacyPalette, ...withoutLegacyPalette } = state
    void _legacyPalette
    const presets = Array.isArray(withoutLegacyPalette.reactPresets)
      ? (withoutLegacyPalette.reactPresets as ReactPreset[]).map((preset) => {
          const params = preset.params as ReactPresetParams & {
            colorShift?: number
            complexity?: number
          }
          const {
            colorShift: _colorShift,
            complexity: _complexity,
            ...functionalParams
          } = params
          void _colorShift
          void _complexity
          const scenes = Array.isArray(preset.scenes)
            ? preset.scenes.map((scene) => {
                const legacyScene = scene as typeof scene & { palette?: unknown }
                const { palette: _scenePalette, ...sceneWithoutPalette } = legacyScene
                void _scenePalette
                const sceneParams = scene.params as Partial<ReactPresetParams> & {
                  colorShift?: number
                  complexity?: number
                }
                const {
                  colorShift: _sceneColorShift,
                  complexity: _sceneComplexity,
                  ...functionalSceneParams
                } = sceneParams
                void _sceneColorShift
                void _sceneComplexity
                return { ...sceneWithoutPalette, params: functionalSceneParams }
              })
            : preset.scenes
          return { ...preset, params: functionalParams, scenes }
        })
      : withoutLegacyPalette.reactPresets
    state = { ...withoutLegacyPalette, reactPresets: presets }
  }
  if (version < 24) {
    const presets = Array.isArray(state.reactPresets)
      ? state.reactPresets as ReactPreset[]
      : DEFAULT_REACT_PRESETS
    state = {
      ...state,
      reactPresets: normalizeCinematicPresetCollection(presets),
    }
  }
  if (version < 25) {
    const presets = Array.isArray(state.reactPresets)
      ? normalizeCinematicPresetCollection(state.reactPresets as ReactPreset[])
      : DEFAULT_REACT_PRESETS
    state = {
      ...state,
      cinematicConfigsByPresetId: normalizeCinematicConfigOverrides(state.cinematicConfigsByPresetId, presets),
      cinematicSeedLocksByPresetId: normalizeCinematicSeedLocks(state.cinematicSeedLocksByPresetId, presets),
      cinematicWorldsUiMode: state.cinematicWorldsUiMode === 'advanced' ? 'advanced' : 'simple',
    }
  }
  if (version < 26) {
    const presets = Array.isArray(state.reactPresets)
      ? normalizeCinematicPresetCollection(state.reactPresets as ReactPreset[])
      : DEFAULT_REACT_PRESETS
    state = {
      ...state,
      reactPresets: presets,
      cinematicConfigsByPresetId: normalizeCinematicConfigOverrides(state.cinematicConfigsByPresetId, presets),
      cinematicSeedLocksByPresetId: normalizeCinematicSeedLocks(state.cinematicSeedLocksByPresetId, presets),
    }
  }
  if (version < 35) {
    const presets = Array.isArray(state.reactPresets)
      ? state.reactPresets as ReactPreset[]
      : DEFAULT_REACT_PRESETS
    state = {
      ...state,
      reactPresets: normalizeCinematicPresetCollection(presets),
    }
  }
  if (version < 36) {
    const presets = removeRetiredReactPresets(
      Array.isArray(state.reactPresets)
        ? state.reactPresets as ReactPreset[]
        : DEFAULT_REACT_PRESETS,
    )
    const pads = repairRetiredReactPresetPadAssignments(
      Array.isArray(state.performancePads)
        ? state.performancePads as ReactPerformancePad[]
        : DEFAULT_PERFORMANCE_PADS,
    )
    state = {
      ...state,
      activeReactPresetId: replaceRetiredReactPresetId(state.activeReactPresetId),
      reactPresets: normalizeCinematicPresetCollection(presets),
      performancePads: pads,
      cinematicConfigsByPresetId: normalizeCinematicConfigOverrides(state.cinematicConfigsByPresetId, presets),
      cinematicSeedLocksByPresetId: normalizeCinematicSeedLocks(state.cinematicSeedLocksByPresetId, presets),
    }
  }
  if (version < 37) {
    state = sanitizeRetiredNeonLatticeReactState(state)
  }
  if (version < 39) {
    state = {
      ...state,
      activeReactPresetId: replaceRetiredReactPresetId(state.activeReactPresetId),
    }
  }
  if (version < 43) {
    state = sanitizeRetiredReactPresetState(state)
  }
  if (version < 48) {
    state = {
      ...state,
      pixGridState: normalizePixGridState(state.pixGridState),
    }
  }
  if (version < 49) {
    // Patch 5 promotes presets into editable scenes and migrates legacy sparse
    // overrides into compact mode/color/opacity tuples.
    state = {
      ...state,
      pixGridState: normalizePixGridState(state.pixGridState),
    }
  }
  if (version < 50) {
    state = {
      ...state,
      pixGridActionCuesByTrackId: normalizePixGridActionCueMap(state.pixGridActionCuesByTrackId),
    }
  }
  if (version < 51) {
    state = {
      ...state,
      pixGridState: normalizePixGridState(state.pixGridState),
    }
  }
  if (version < 55) {
    // Structural normalization only. Canonical PixGrid preset infrastructure
    // is merged later, after the current and persisted preset registries have
    // been reconciled by mergeReactStoreState.
    state = {
      ...state,
      pixGridState: normalizePixGridState(state.pixGridState),
    }
  }
  if (version < 57) {
    // Patch 3 versions CANVAS Dry Source Mix semantics. The normalizer is idempotent,
    // so imported current-version documents also remain safe below.
    state = {
      ...state,
      canvasPresetSettings: normalizeCanvasPresetSettings(state.canvasPresetSettings),
    }
  }
  if (version < 61) {
    // Production integration: canonical PixGrid built-ins are repaired from the
    // source registry after older serialized preset objects have been decoded.
    state = {
      ...state,
      pixGridState: ensurePixGridCanonicalPresetIntegrity(state.pixGridState),
    }
  }
  if (version < 62) {
    // Decks are project-scoped normalized documents. Missing legacy fields become
    // an empty collection; malformed entries are discarded without touching the
    // rest of the imported project snapshot.
    state = {
      ...state,
      pixGridDecks: normalizePixGridDeckCollection(state.pixGridDecks),
    }
  }
  if (version < 63) {
    // Stage 2 adds immutable source-media snapshots to committed Deck items.
    // Existing Stage 1 Decks receive deterministic legacy fingerprints and no
    // runtime URLs or bytes are introduced into project state.
    state = {
      ...state,
      pixGridDecks: normalizePixGridDeckCollection(state.pixGridDecks),
    }
  }
  if (version < 64) {
    // Marquee Sign Cycle retirement shield. The same sanitizer also runs below
    // for current-version imports, so old project files cannot bypass this
    // migration after local persistence has already advanced.
    state = sanitizeRetiredReactPresetState(state)
  }
  if (version < 65) {
    // Fractures extends the canonical CANVAS settings document without
    // replacing existing preset values. Missing fields are added lazily on
    // hydration and malformed enum/numeric values are repaired here.
    state = {
      ...state,
      canvasPresetSettings: normalizeCanvasPresetSettings(state.canvasPresetSettings),
    }
  }
  if (version < 66) {
    // Cinema is a preset-free production engine. Preserve an imported Cinema
    // selection while removing any stale legacy preset association that older
    // or hand-authored snapshots may carry.
    if (state.activeReactEngineId === 'cinema') {
      state = {
        ...state,
        activeReactPresetId: null,
      }
    }
  }
  if (version < 67) {
    // Retire Shader Pads and Cinematic Worlds as public engine identities and
    // move their selection and performance destinations to Cinema 2.0.
    state = retireLegacyReactEngineState(state, originalLegacySelection)
  }
  if (version < 70) {
    // Canvas Show Manager Stage 1 adds a dedicated authored Show collection.
    // Existing global Canvas runtime and preset state remains independent.
    const shows = normalizeCanvasShowManagerShows(state.canvasShowManagerShows)
    state = {
      ...state,
      canvasShowManagerShows: shows,
      canvasShowManagerActiveShowId: normalizeCanvasShowManagerActiveShowId(
        state.canvasShowManagerActiveShowId,
        shows,
      ),
    }
  }
  if (version < 71) {
    // Canvas Show Manager Stage 2 normalizes legacy section-only Shows into the
    // four-layer media authoring schema without touching existing Canvas runtime state.
    const shows = normalizeCanvasShowManagerShows(state.canvasShowManagerShows)
    state = {
      ...state,
      canvasShowManagerShows: shows,
      canvasShowManagerActiveShowId: normalizeCanvasShowManagerActiveShowId(
        state.canvasShowManagerActiveShowId,
        shows,
      ),
    }
  }
  if (version < 72) {
    // Stage 4 adds normalized, neutral per-element Display, Transitions, and FX.
    // Re-normalization preserves Stage 3 pixels while upgrading legacy elements.
    const shows = normalizeCanvasShowManagerShows(state.canvasShowManagerShows)
    state = {
      ...state,
      canvasShowManagerShows: shows,
      canvasShowManagerActiveShowId: normalizeCanvasShowManagerActiveShowId(
        state.canvasShowManagerActiveShowId,
        shows,
      ),
    }
  }
  if (version < 73) {
    // Audio-bound Show Manager Stage 1 introduces one engine-independent Show registry.
    // Legacy engine Shows remain representable without fabricating an audio association.
    const canvasShows = normalizeCanvasShowManagerShows(state.canvasShowManagerShows)
    state = {
      ...state,
      showManagerShows: mergeLegacyShowManagerRecords(state.showManagerShows, [
        ...canvasShows.map(show => ({ id: show.id, name: show.name, engineId: 'canvas' as const })),
      ]),
    }
  }
  if (version < 74) {
    // Stage 3 adds a Show-owned Track Map snapshot. Do not guess whether legacy
    // engine timing was authored during persistence migration because canonical
    // linked-track analysis is unavailable here. Runtime reconciliation performs
    // that comparison once analysis resolves and only replaces provable defaults.
    state = {
      ...state,
      showManagerShows: normalizeShowManagerShows(state.showManagerShows),
    }
  }
  if (version < 75) {
    // CANVAS Layering Stage 1 replaces the historical flat Performance Pool
    // with canonical authored layers plus named pools. The normalizer performs
    // the deterministic flat-pool migration without touching unrelated CANVAS state.
    state = {
      ...state,
      canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(state.canvasOrchestrationSettings),
    }
  }
  if (version < 76) {
    // Headliner Stage 1 persists only stable authoring preferences. Unknown or
    // missing future mode/source tokens fall back to the current safe defaults.
    state = {
      ...state,
      headlinerSettings: normalizeHeadlinerSettings(state.headlinerSettings),
    }
  }
  if (version < 77) {
    state = {
      ...state,
      canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(state.canvasOrchestrationSettings),
    }
  }
  if (version < 78) {
    // Phase 4 makes Cinema 2.0 the durable destination for every historical
    // Cinema identity and removes the Stage-23 legacy-composition handoff.
    state = retireLegacyReactEngineState(state, originalLegacySelection)
  }
  if (version < 80) {
    // SHIFTGRID P0 adds an isolated, versioned settings document to CANVAS.
    // Normalization backfills defaults without altering existing preset IDs,
    // Fractures settings, CUTBANK settings, media pools, or active media.
    state = {
      ...state,
      canvasPresetSettings: normalizeCanvasPresetSettings(state.canvasPresetSettings),
    }
  }
  if (Array.isArray(state.reactPresets)) {
    state = {
      ...state,
      reactPresets: normalizeCinematicPresetCollection(state.reactPresets as ReactPreset[]),
    }
  }
  const normalizedCanvasShowManagerShows = normalizeCanvasShowManagerShows(state.canvasShowManagerShows)
  const normalizedShowManagerShows = mergeLegacyShowManagerRecords(state.showManagerShows, [
    ...normalizedCanvasShowManagerShows.map(show => ({ id: show.id, name: show.name, engineId: 'canvas' as const })),
  ])
  state = {
    ...state,
    showManagerShows: normalizedShowManagerShows,
    headlinerSettings: normalizeHeadlinerSettings(state.headlinerSettings),
    xyScopeSettings: normalizeXyScopeSettings(state.xyScopeSettings),
    canvasEngineSettings: normalizeCanvasEngineSettings(state.canvasEngineSettings),
    canvasShowManagerShows: normalizedCanvasShowManagerShows,
    canvasShowManagerActiveShowId: normalizeCanvasShowManagerActiveShowId(
      state.canvasShowManagerActiveShowId,
      normalizedCanvasShowManagerShows,
    ),
    selectedCanvasPresetId: normalizeCanvasPresetId(state.selectedCanvasPresetId),
    canvasPresetSettings: normalizeCanvasPresetSettings(state.canvasPresetSettings),
    canvasPresetOverride: normalizeCanvasPresetOverride(
      state.canvasPresetOverride,
      normalizeCanvasPresetId(state.selectedCanvasPresetId),
    ),
    pixGridState: ensurePixGridCanonicalPresetIntegrity(state.pixGridState),
    pixGridDecks: normalizePixGridDeckCollection(state.pixGridDecks),
    pixGridActionCuesByTrackId: normalizePixGridActionCueMap(state.pixGridActionCuesByTrackId),
  }
  // Imported and current-version snapshots do not always pass through a numbered migration, so the Sound Drawing
  // retirement runs on every load (it is idempotent).
  const retiredLegacyState = retireLegacyReactEngineState(retireSoundDrawingEngineState(state), originalLegacySelection)
  return sanitizeRetiredReactPresetState(
    sanitizeRetiredNeonLatticeReactState(retiredLegacyState),
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function reactStorePartialize(s: ReactStoreState) {
  const persistedDecks = normalizePixGridDeckCollection(s.pixGridDecks)
  const coherentReactPresets = reconcilePixGridDeckGeneratedPresets(s.reactPresets, persistedDecks)
  const validGeneratedPresetIds = validPixGridDeckGeneratedPresetIds(persistedDecks)
  const danglingGeneratedPresetIds = collectInvalidPixGridDeckGeneratedPresetIds(
    validGeneratedPresetIds,
    s.performancePads,
    s.presetAutomationCuesByTrackId,
    [],
    s.activeReactPresetId,
  )
  const coherentPixGridState = reconcilePixGridDeckPixGridStateReference(
    s.pixGridState,
    coherentReactPresets,
    validGeneratedPresetIds,
  )
  const repairedSelection = repairReactEnginePresetSelection(
    s.activeReactPresetId,
    s.activeReactEngineId,
    coherentReactPresets,
  )
  const persistedSelection = repairedSelection
  const persisted = {
    activeReactPresetId:                persistedSelection.activeReactPresetId,
    activeReactEngineId:                persistedSelection.activeReactEngineId,
    headlinerSettings:                   normalizeHeadlinerSettings(s.headlinerSettings),
    xyScopeSettings:                     normalizeXyScopeSettings(s.xyScopeSettings),
    cinema2Workspace:                   normalizeCinema2WorkspaceDocument(s.cinema2Workspace),
    reactPresets:                       coherentReactPresets,
    pixGridState:                       coherentPixGridState,
    pixGridDecks:                       persistedDecks,
    cinematicConfigsByPresetId:         s.cinematicConfigsByPresetId,
    cinematicSeedLocksByPresetId:       s.cinematicSeedLocksByPresetId,
    cinematicWorldsUiMode:              s.cinematicWorldsUiMode,
    canvasEngineSettings:                createCanvasEngineSettingsForPersistence(s.canvasEngineSettings),
    selectedCanvasMediaId:              s.selectedCanvasMediaId,
    activeCanvasMediaId:                s.activeCanvasMediaId,
    canvasMediaTimingById:              normalizeCanvasMediaTimingById(s.canvasMediaTimingById),
    selectedCanvasPresetId:             s.selectedCanvasPresetId,
    canvasPresetSettings:               normalizeCanvasPresetSettings(s.canvasPresetSettings),
    canvasPresetOverride:               s.canvasPresetOverride,
    canvasOrchestrationSettings:         createCanvasOrchestrationSettingsForPersistence(s.canvasOrchestrationSettings),
    showManagerShows:                    normalizeShowManagerShows(s.showManagerShows),
    canvasShowManagerShows:              normalizeCanvasShowManagerShows(s.canvasShowManagerShows),
    canvasShowManagerActiveShowId:       normalizeCanvasShowManagerActiveShowId(
      s.canvasShowManagerActiveShowId,
      s.canvasShowManagerShows,
    ),
    performancePads:                    clearReactPresetPadAssignments(s.performancePads, danglingGeneratedPresetIds),
    manualTrackSectionsByTrackId:       s.manualTrackSectionsByTrackId,
    suppressedAutoSectionsByTrackId:    s.suppressedAutoSectionsByTrackId,
    presetAutomationCuesByTrackId:      removeReactPresetAutomationCueAssignments(
      s.presetAutomationCuesByTrackId,
      danglingGeneratedPresetIds,
    ),
    pixGridActionCuesByTrackId:          normalizePixGridActionCueMap(
      sanitizeRetiredPixGridMarqueeActionCueMap(s.pixGridActionCuesByTrackId),
    ),
    reactIntensity:       s.reactIntensity,
    reactMotion:          s.reactMotion,
    reactGlow:            s.reactGlow,
    reactBassReactivity:  s.reactBassReactivity,
    reactTrailDecay:      s.reactTrailDecay,
    reactFogDensity:      s.reactFogDensity,
    reactParticleDensity: s.reactParticleDensity,
  }
  return sanitizeRetiredReactPresetState(
    sanitizeRetiredNeonLatticeReactState(persisted),
  ) as typeof persisted
}

export type ReactPersistedState = ReturnType<typeof reactStorePartialize>

/**
 * Authored/project data is intentionally kept out of synchronous localStorage.
 * These fields are structured-cloned into IndexedDB by reactPersistStorage.
 */
export const REACT_PROJECT_STATE_KEYS = [
  'headlinerSettings',
  'xyScopeSettings',
  'cinema2Workspace',
  'reactPresets',
  'pixGridState',
  'pixGridDecks',
  'cinematicConfigsByPresetId',
  'cinematicSeedLocksByPresetId',
  'cinematicWorldsUiMode',
  'canvasEngineSettings',
  'selectedCanvasMediaId',
  'activeCanvasMediaId',
  'canvasMediaTimingById',
  'selectedCanvasPresetId',
  'canvasPresetSettings',
  'canvasPresetOverride',
  'canvasOrchestrationSettings',
  'showManagerShows',
  'canvasShowManagerShows',
  'canvasShowManagerActiveShowId',
  'manualTrackSectionsByTrackId',
  'suppressedAutoSectionsByTrackId',
  'presetAutomationCuesByTrackId',
  'pixGridActionCuesByTrackId',
] as const satisfies readonly (keyof ReactPersistedState)[]

export function mergeReactStoreState(
  persistedState: unknown,
  currentState: ReactStoreState,
): ReactStoreState {
  const rawPersisted = sanitizeRetiredLaserDmxState(persistedState)
  const importedLegacySelection = normalizeCinema2LegacySelectionMigration(
    rawPersisted.activeReactEngineId,
    rawPersisted.activeReactPresetId,
  )
  const persisted = retireLegacyReactEngineState(
    sanitizeRetiredReactPresetState(sanitizeRetiredNeonLatticeReactState(rawPersisted)),
    importedLegacySelection,
  ) as Partial<ReactPersistedState>
  const persistedPresets = Array.isArray(persisted.reactPresets)
    ? removeRetiredReactPresets(persisted.reactPresets)
    : undefined
  const normalizedDecks = normalizePixGridDeckCollection(persisted.pixGridDecks).map(deck => (
    deck.presetCreated || persistedPresets?.some(preset => preset.id === deck.generatedPresetId)
      ? { ...deck, presetCreated: true }
      : deck
  ))
  const reactPresets = reconcilePixGridDeckGeneratedPresets(normalizeCinematicPresetCollection(
    removeRetiredReactPresets(mergeReactPresetCollection(currentState.reactPresets, persistedPresets)),
  ), normalizedDecks)
  sanitizeReactPresetFavorites(
    reactPresets
      .filter(preset => !RETIRED_NEON_LATTICE_BUILT_IN_PRESET_IDS.has(preset.id))
      .map(preset => preset.id),
  )
  const mergedPerformancePads = migrateLegacyPerformancePadsToCinema2(
    repairRetiredReactPresetPadAssignments(
      mergeCollectionsById(currentState.performancePads, persisted.performancePads),
    ),
    resolveCinema2SourceForLegacyComposition,
  )
  const mergedPresetAutomationCues = migrateLegacyPresetAutomationCuesToCinema2(
    persisted.presetAutomationCuesByTrackId ?? currentState.presetAutomationCuesByTrackId,
    resolveCinema2SourceForLegacyComposition,
  )
  const danglingGeneratedPresetIds = collectInvalidPixGridDeckGeneratedPresetIds(
    validPixGridDeckGeneratedPresetIds(normalizedDecks),
    mergedPerformancePads,
    mergedPresetAutomationCues,
    [],
    typeof persisted.activeReactPresetId === 'string'
      ? persisted.activeReactPresetId
      : currentState.activeReactPresetId,
  )
  const performancePads = clearReactPresetPadAssignments(mergedPerformancePads, danglingGeneratedPresetIds)
  const presetAutomationCuesByTrackId = removeReactPresetAutomationCueAssignments(
    mergedPresetAutomationCues,
    danglingGeneratedPresetIds,
  )
  const cinematicConfigsByPresetId = normalizeCinematicConfigOverrides(
    persisted.cinematicConfigsByPresetId ?? currentState.cinematicConfigsByPresetId,
    reactPresets,
  )
  const cinematicSeedLocksByPresetId = normalizeCinematicSeedLocks(
    persisted.cinematicSeedLocksByPresetId ?? currentState.cinematicSeedLocksByPresetId,
    reactPresets,
  )
  const persistedUiMode = persisted.cinematicWorldsUiMode ?? currentState.cinematicWorldsUiMode
  const cinematicWorldsUiMode: CinematicWorldsUiMode = persistedUiMode === 'advanced' ? 'advanced' : 'simple'
  const rawPixGridState = reconcilePixGridDeckPixGridStateReference(
    persisted.pixGridState ?? currentState.pixGridState,
    reactPresets,
    validPixGridDeckGeneratedPresetIds(normalizedDecks),
  )
  const merged = {
    ...currentState,
    ...persisted,
    reactPresets,
    headlinerSettings: normalizeHeadlinerSettings(persisted.headlinerSettings ?? currentState.headlinerSettings),
    xyScopeSettings: normalizeXyScopeSettings(persisted.xyScopeSettings ?? currentState.xyScopeSettings),
    cinema2Workspace: normalizeCinema2WorkspaceDocument(
      persisted.cinema2Workspace ?? currentState.cinema2Workspace,
    ),
    performancePads,
    presetAutomationCuesByTrackId,
    cinematicConfigsByPresetId,
    cinematicSeedLocksByPresetId,
    cinematicWorldsUiMode,
    pixGridState: normalizePixGridState(rawPixGridState),
    pixGridDecks: normalizedDecks,
    pixGridActionCuesByTrackId: normalizePixGridActionCueMap(
      persisted.pixGridActionCuesByTrackId ?? currentState.pixGridActionCuesByTrackId,
    ),
    canvasEngineSettings: normalizeCanvasEngineSettings(
      persisted.canvasEngineSettings ?? currentState.canvasEngineSettings,
    ),
    selectedCanvasPresetId: normalizeCanvasPresetId(
      persisted.selectedCanvasPresetId ?? currentState.selectedCanvasPresetId,
    ),
    canvasPresetSettings: normalizeCanvasPresetSettings(
      persisted.canvasPresetSettings ?? currentState.canvasPresetSettings,
    ),
    canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(
      persisted.canvasOrchestrationSettings ?? currentState.canvasOrchestrationSettings,
    ),
    canvasShowManagerShows: normalizeCanvasShowManagerShows(
      persisted.canvasShowManagerShows ?? currentState.canvasShowManagerShows,
    ),
    canvasShowManagerActiveShowId: null,
    canvasPresetOverride: normalizeCanvasPresetOverride(
      persisted.canvasPresetOverride ?? currentState.canvasPresetOverride,
      normalizeCanvasPresetId(persisted.selectedCanvasPresetId ?? currentState.selectedCanvasPresetId),
    ),
  } as ReactStoreState
  const repairedSelection = repairReactEnginePresetSelection(
    merged.activeReactPresetId,
    merged.activeReactEngineId,
    reactPresets,
  )
  const activePixGridPreset = repairedSelection.activeReactEngineId === 'pixGrid'
    ? reactPresets.find(preset => preset.id === repairedSelection.activeReactPresetId && preset.engine === 'pixGrid') ?? null
    : null
  const persistedPixGridPreset = merged.pixGridState.selectedPresetId
    ? reactPresets.find(preset => preset.id === merged.pixGridState.selectedPresetId && preset.engine === 'pixGrid') ?? null
    : null
  const canonicalActivePixGridPreset = activePixGridPreset
    ? PIX_GRID_PRESET_BY_ID.get(activePixGridPreset.id) ?? activePixGridPreset
    : null
  const canonicalPersistedPixGridPreset = persistedPixGridPreset
    ? PIX_GRID_PRESET_BY_ID.get(persistedPixGridPreset.id) ?? persistedPixGridPreset
    : null
  const preserveCustomPixGridState = merged.pixGridState.selectedPresetId == null
    || (merged.pixGridState.configuration.origin === 'custom' && !canonicalPersistedPixGridPreset)
  const pixGridState = canonicalActivePixGridPreset
    && !preserveCustomPixGridState
    && merged.pixGridState.selectedPresetId !== canonicalActivePixGridPreset.id
    ? applyPixGridPresetSettings(
        merged.pixGridState,
        canonicalActivePixGridPreset.id,
        canonicalActivePixGridPreset.pixGridSettings,
      )
    : ensurePixGridCanonicalPresetIntegrity(
        rawPixGridState,
        preserveCustomPixGridState
          ? null
          : canonicalActivePixGridPreset?.id ?? canonicalPersistedPixGridPreset?.id ?? null,
      )
  const activeCanvasMediaId = merged.activeCanvasMediaId
    ?? merged.selectedCanvasMediaId
    ?? merged.canvasEngineSettings.selectedMediaId
    ?? null
  let canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings(merged.canvasOrchestrationSettings)
  if (canvasOrchestrationSettings.renderMode === 'single' && activeCanvasMediaId) {
    canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
      ...canvasOrchestrationSettings,
      primaryLayer: retargetCanvasPrimaryLayerForMedia(canvasOrchestrationSettings, activeCanvasMediaId),
    })
  }

  return {
    ...merged,
    ...repairedSelection,
    pixGridState,
    showManagerShows: mergeLegacyShowManagerRecords(persisted.showManagerShows, [
      ...merged.canvasShowManagerShows.map(show => ({ id: show.id, name: show.name, engineId: 'canvas' as const })),
    ]),
    canvasShowManagerActiveShowId: normalizeCanvasShowManagerActiveShowId(
      persisted.canvasShowManagerActiveShowId,
      merged.canvasShowManagerShows,
    ),
    canvasEngineSettings: createCanvasEngineSettingsForPersistence(merged.canvasEngineSettings),
    canvasOrchestrationSettings,
    cinema2Workspace: reconcileCinema2PoolReferences(merged.cinema2Workspace, canvasOrchestrationSettings.mediaPools),
    canvasPresetOverride: merged.canvasEngineSettings.autoSelectEnabled || merged.canvasPresetOverride?.source !== 'auto'
      ? merged.canvasPresetOverride
      : null,
    canvasMediaItems: [],
    canvasMediaTimingById: normalizeCanvasMediaTimingById(merged.canvasMediaTimingById),
    selectedCanvasMediaId: merged.selectedCanvasMediaId ?? merged.canvasEngineSettings.selectedMediaId ?? null,
    activeCanvasMediaId,
    canvasVideoRestartRevision: currentState.canvasVideoRestartRevision,
    selectedCanvasLayerId: null,
    canvasControlScope: { kind: 'canvas' },
    canvasShowManagerEditingShowId: null,
    showManagerEditingShowId: null,
    canvasShowManagerEditingSectionId: null,
    canvasShowManagerEditingElementId: null,
    canvasShowManagerUndoStack: [],
    canvasShowManagerRedoStack: [],
    canvasShowManagerHistoryTransaction: null,
    pixGridUndoStack: [],
    pixGridRedoStack: [],
    pixGridHistoryTransaction: null,
    pixGridDeckUndoStack: [],
    pixGridDeckRedoStack: [],
    pixGridDeckHistoryTransaction: null,
    pixGridDeckProjectEpoch: currentState.pixGridDeckProjectEpoch + 1,
    performanceActionEvent: null,
    performanceActionEvents: [],
    performanceActionSeq: currentState.performanceActionSeq,
    performanceActionToggleStates: {},
  }
}

const REACT_STORE_PERSISTENCE_NAME = 'drmvyz:react-store'
const REACT_STORE_PERSISTENCE_VERSION = 86
let showManagerLibraryMutationInFlight = false
const showManagerCloudRevisions = new Map<string, number>()
const SHOW_MANAGER_CLOUD_MIGRATION_MARKER_KEY = 'drmvyz:show-manager-cloud-migration-users:v1'
type ShowManagerCloudMigrationState = 'none' | 'started' | 'complete'

function readShowManagerCloudMigrationStates(): Record<string, Exclude<ShowManagerCloudMigrationState, 'none'>> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const parsed = JSON.parse(localStorage.getItem(SHOW_MANAGER_CLOUD_MIGRATION_MARKER_KEY) ?? '{}')
    // Compatibility with an early marker shape used while this migration was developed.
    if (Array.isArray(parsed)) {
      return Object.fromEntries(parsed.filter(value => typeof value === 'string').map(userId => [userId, 'complete']))
    }
    if (!parsed || typeof parsed !== 'object') return {}
    return Object.fromEntries(Object.entries(parsed).flatMap(([userId, value]) =>
      value === 'started' || value === 'complete' ? [[userId, value]] : []
    )) as Record<string, Exclude<ShowManagerCloudMigrationState, 'none'>>
  } catch {
    return {}
  }
}

function getShowManagerCloudMigrationState(userId: string): ShowManagerCloudMigrationState {
  return readShowManagerCloudMigrationStates()[userId] ?? 'none'
}

function setShowManagerCloudMigrationState(
  userId: string,
  state: Exclude<ShowManagerCloudMigrationState, 'none'>,
): void {
  if (typeof localStorage === 'undefined') return
  try {
    const states = readShowManagerCloudMigrationStates()
    states[userId] = state
    localStorage.setItem(SHOW_MANAGER_CLOUD_MIGRATION_MARKER_KEY, JSON.stringify(states))
  } catch {
    // Migration metadata is only an anti-resurrection/retry safeguard.
  }
}

function buildShowManagerCloudBundleFromState(
  state: Pick<ReactStoreState, 'showManagerShows' | 'canvasShowManagerShows'>,
  showId: string,
): Omit<ShowManagerCloudBundle, 'revision'> | null {
  const show = state.showManagerShows.find(candidate => candidate.id === showId) ?? null
  if (!show?.linkedAudioTrackId) return null
  const canvas = show.engineIds.includes('canvas')
    ? state.canvasShowManagerShows.find(candidate => candidate.id === showId) ?? null
    : null
  if (show.engineIds.includes('canvas') && !canvas) return null
  return {
    show,
    canvas: canvas ? { ...canvas, id: show.id, name: show.name } : null,
  }
}

function normalizeShowManagerCloudBundleForStore(bundle: ShowManagerCloudBundle): ShowManagerCloudBundle {
  const trackSections = bundle.show.trackMap?.sections ?? []
  return {
    ...bundle,
    canvas: bundle.canvas
      ? {
          ...(trackSections.length > 0
            ? syncCanvasShowManagerSectionsToTrackMap(bundle.canvas, trackSections)
            : bundle.canvas),
          id: bundle.show.id,
          name: bundle.show.name,
        }
      : null,
  }
}

async function persistShowManagerLocalCache(state: ReactStoreState, fallbackMessage: string): Promise<boolean> {
  try {
    await reactPersistStorage.setItem(REACT_STORE_PERSISTENCE_NAME, {
      state: reactStorePartialize(state) as unknown as Record<string, unknown>,
      version: REACT_STORE_PERSISTENCE_VERSION,
    })
    return useReactPersistenceStatusStore.getState().phase !== 'error'
  } catch (error) {
    useReactPersistenceStatusStore.setState({
      phase: 'error',
      error: error instanceof Error ? error.message : fallbackMessage,
      retryPending: false,
    })
    return false
  }
}

function reportShowManagerCloudFailure(message: string): void {
  useReactPersistenceStatusStore.setState({ phase: 'error', error: message, retryPending: false })
}

async function waitForReactStoreHydration(): Promise<void> {
  if (useReactStore.persist.hasHydrated()) return
  await new Promise<void>(resolve => {
    const unsubscribe = useReactStore.persist.onFinishHydration(() => {
      unsubscribe()
      resolve()
    })
  })
}

async function persistShowManagerAuthoredBundle(
  state: ReactStoreState,
  showId: string,
  fallbackMessage: string,
): Promise<boolean> {
  const bundle = buildShowManagerCloudBundleFromState(state, showId)
  if (!bundle) {
    reportShowManagerCloudFailure('The Show is missing required authored engine data and cannot be saved.')
    return false
  }
  const saved = await saveShowManagerCloudBundle(bundle, showManagerCloudRevisions.get(showId) ?? null)
  if (!saved.ok) {
    reportShowManagerCloudFailure(saved.message)
    return false
  }
  if (saved.mode === 'cloud' && saved.bundle) {
    showManagerCloudRevisions.set(showId, saved.bundle.revision)
  }
  const cached = await persistShowManagerLocalCache(state, fallbackMessage)
  return saved.mode === 'cloud' ? true : cached
}

// Saved per signed-in account (see lib/accountScopedPersistence.ts): projects, shows, pads and presets never cross accounts.
export const reactPersistStorage = scopeStorageToAccount(createSplitPersistStorage<Record<string, unknown>>({
  projectKeys: REACT_PROJECT_STATE_KEYS,
  onStatusChange: handleReactPersistenceStatus,
})) as ReturnType<typeof createSplitPersistStorage<Record<string, unknown>>>

/** A CANVAS scene's recipe as it starts for this user: BPM Sync stays off when "Auto-enable BPM Sync" is off. */
function sceneStartSettings(recipe: Parameters<typeof normalizeCanvasPresetSettings>[0]) {
  const settings = normalizeCanvasPresetSettings(recipe)
  return getBpmSyncAutoEnable() ? settings : withCanvasBpmSyncOff(settings)
}

export const useReactStore = create<ReactStoreState>()(
  persist(
    (set, get) => ({
      activeReactPresetId: INITIAL_PRESET_ID,
      activeReactEngineId: INITIAL_ENGINE_ID,
      reactPresets: DEFAULT_REACT_PRESETS,
      headlinerSettings: normalizeHeadlinerSettings(DEFAULT_HEADLINER_SETTINGS),
      setHeadlinerSettings: (patch) => set((state) => {
        // Choosing an effect an admin has not released or has switched off keeps the current one.
        const blocked = patch.presetId != null && !presetUsableOrReport('headliner', patch.presetId)
        const { presetId: _presetId, ...rest } = patch
        return { headlinerSettings: normalizeHeadlinerSettings({ ...state.headlinerSettings, ...(blocked ? rest : patch) }) }
      }),
      xyScopeSettings: normalizeXyScopeSettings(DEFAULT_XY_SCOPE_SETTINGS),
      setXyScopeSettings: (patch) => set((state) => ({
        xyScopeSettings: normalizeXyScopeSettings({ ...state.xyScopeSettings, ...patch }),
      })),
      pendingCinemaLegacySelectionMigration: null,
      completeCinemaLegacySelectionMigration: () => set({ pendingCinemaLegacySelectionMigration: null }),
      cinema2Workspace: createEmptyCinema2WorkspaceDocument(),
      activateCinema2Workspace: (request) => {
        if (blockTextSceneNavigation(() => { get().activateCinema2Workspace(request) })) {
          return { ok: false, document: get().cinema2Workspace, state: null, diagnostics: [{ code: 'CINEMA2_TEXT_SCENE_NAVIGATION_PENDING', message: 'Resolve unsaved Text Scene changes before switching scenes.', path: '$.activePresetId' }] }
        }
        if (!presetUsableOrReport('cinema2', request.presetId, cinema2NativePresetRegistry.get(request.presetId)?.metadata.name)) {
          return { ok: false, document: get().cinema2Workspace, state: null, diagnostics: [{ code: 'CINEMA2_PRESET_UNAVAILABLE', message: 'This scene is not available.', path: '$.activePresetId' }] }
        }
        const result = activateCinema2WorkspaceDocument(get().cinema2Workspace, request)
        if (result.ok) set({ cinema2Workspace: result.document })
        return result
      },
      storeCinema2WorkspacePresetState: (state) => set(current => ({
        cinema2Workspace: reconcileCinema2PoolReferences(
          storeCinema2WorkspacePresetDocumentState(current.cinema2Workspace, state),
          current.canvasOrchestrationSettings.mediaPools,
        ),
      })),
      archiveLegacyCinemaDocument: (legacyDocument, archivedAt) => set(current => ({
        cinema2Workspace: archiveLegacyCinemaDocument(current.cinema2Workspace, legacyDocument, archivedAt),
      })),
      pixGridState: createDefaultPixGridState(),
      pixGridUndoStack: [],
      pixGridRedoStack: [],
      pixGridHistoryTransaction: null,
      pixGridDecks: [],
      pixGridDeckProjectEpoch: 0,
      pixGridDeckUndoStack: [],
      pixGridDeckRedoStack: [],
      pixGridDeckHistoryTransaction: null,
      cinematicConfigsByPresetId: {},
      cinematicSeedLocksByPresetId: {},
      cinematicWorldsUiMode: 'simple',
      canvasEngineSettings: { ...DEFAULT_CANVAS_ENGINE_SETTINGS },
      canvasMediaItems: [],
      canvasMediaTimingById: {},
      selectedCanvasMediaId: null,
      activeCanvasMediaId: null,
      selectedCanvasPresetId: DEFAULT_CANVAS_PRESET_ID,
      canvasPresetSettings: { ...DEFAULT_CANVAS_PRESET_SETTINGS },
      canvasPresetOverride: DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
      canvasVideoRestartRevision: 0,
      canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(DEFAULT_CANVAS_ORCHESTRATION_SETTINGS),
      selectedCanvasLayerId: null,
      canvasControlScope: { kind: 'canvas' },
      canvasOrchestrationEditingLayerRole: 'hero',
      showManagerShows: [],
      showManagerEditingShowId: null,
      canvasShowManagerShows: [],
      canvasShowManagerActiveShowId: null,
      canvasShowManagerEditingShowId: null,
      canvasShowManagerEditingSectionId: null,
      canvasShowManagerEditingElementId: null,
      canvasShowManagerUndoStack: [],
      canvasShowManagerRedoStack: [],
      canvasShowManagerHistoryTransaction: null,
      manualTrackSectionsByTrackId: {},
      selectedSectionId: null,
      selectedSectionByTrackId: {},
      suppressedAutoSectionsByTrackId: {},
      presetAutomationCuesByTrackId: {},
      pixGridActionCuesByTrackId: {},
      performancePads: migrateLegacyPerformancePadsToCinema2(DEFAULT_PERFORMANCE_PADS),
      activePadId: null,
      oscillatorFontAssets: [],
      fontRemovePending:  null,
      fontRemoveError:    null,
      fontMetadataError:  null,
      fontUploadPending: false,
      fontUploadError:   null,
      fontsLoadState:    'idle',
      fontLoadError:     null,
      performanceActionEvent:         null,
      performanceActionEvents:        [],
      performanceActionSeq:           0,
      performanceActionToggleStates:  {},
      reactIntensity:       0.7,
      reactMotion:          0.5,
      reactGlow:            0.65,
      reactBassReactivity:  0.8,
      reactTrailDecay:      0.08,
      reactFogDensity:      0.5,
      reactParticleDensity: 0.5,
      performancePadTransition: null,

      setPixGridState: (patch) => set((state) => {
        const merged: PixGridState = { ...state.pixGridState, ...patch }
        if (Object.prototype.hasOwnProperty.call(patch, 'pixelOverrides')) {
          merged.scenes = state.pixGridState.scenes.map(scene => scene.id === state.pixGridState.selectedSceneId
            ? { ...scene, pixelOverrides: patch.pixelOverrides ?? [] }
            : scene)
        }
        const normalized = normalizePixGridState(merged)
        const onlyTransientKeys = Object.keys(patch).every(key => (
          key === 'authoringOverlayVisible'
          || key === 'editorTool'
          || key === 'editor'
          || key === 'diagnostics'
          || key === 'selectedSceneId'
        ))
        const authored = onlyTransientKeys ? normalized : markPixGridStateCustomized(normalized)
        return { pixGridState: ensurePixGridCanonicalPresetIntegrity(authored) }
      }),

      setPixGridRequestedQuality: (quality) => set(state => buildPixGridHistoryPatch(
        state,
        applyPixGridRequestedQuality(state.pixGridState, quality),
      )),

      setPixGridQualityMode: (mode) => set(state => buildPixGridHistoryPatch(
        state,
        applyPixGridQualityMode(state.pixGridState, mode),
      )),

      setPixGridPresentation: (patch) => set(state => buildPixGridHistoryPatch(
        state,
        applyPixGridPresentationPatch(state.pixGridState, patch),
      )),

      setPixGridPerformance: (patch) => set(state => buildPixGridHistoryPatch(
        state,
        applyPixGridPerformancePatch(state.pixGridState, patch),
      )),

      loadPixGridProgramPreset: (programId) => set(state => {
        const presetId = PIX_GRID_PRESET_ID_BY_PROGRAM[programId]
        const preset = presetId
          ? state.reactPresets.find(candidate => candidate.id === presetId && candidate.engine === 'pixGrid')
          : null
        if (!preset) return {}
        return {
          ...buildPresetPatchForState(preset, state),
          performancePadTransition: null,
          pixGridUndoStack: [],
          pixGridRedoStack: [],
          pixGridHistoryTransaction: null,
        }
      }),

      changePixGridPerformanceProgramOnly: (programId) => set(state => ({
        ...buildPixGridHistoryPatch(
          state,
          resolvePixGridPerformanceProgramOnly(state.pixGridState, programId),
        ),
        performancePadTransition: null,
      })),

      clearPixGridManualOverride: () => set(state => buildPixGridHistoryPatch(
        state,
        clearPixGridManualOverrideState(state.pixGridState),
      )),

      resetPixGridState: () => set((state) => ({
        pixGridState: resetPixGridStatePreservingSelection(state.pixGridState),
      })),

      setPixGridAuthoringOverlayVisible: (visible) => set((state) => {
        const firstAuthoringEntry = visible && !state.pixGridState.editor.hasEnteredAuthoring
        return {
          pixGridState: normalizePixGridState({
            ...state.pixGridState,
            authoringOverlayVisible: visible,
            editorTool: firstAuthoringEntry && state.pixGridState.editorTool === 'select'
              ? 'pencil'
              : state.pixGridState.editorTool,
            editor: {
              ...state.pixGridState.editor,
              hasEnteredAuthoring: state.pixGridState.editor.hasEnteredAuthoring || visible,
              selectedLayerId: firstAuthoringEntry ? null : state.pixGridState.editor.selectedLayerId,
            },
          }),
        }
      }),

      applyPixGridAuthoringState: (nextState) => set(state => buildPixGridHistoryPatch(state, nextState)),

      beginPixGridHistoryTransaction: () => set(state => state.pixGridHistoryTransaction
        ? {}
        : { pixGridHistoryTransaction: normalizePixGridState(state.pixGridState) }),

      commitPixGridHistoryTransaction: () => set(state => {
        const base = state.pixGridHistoryTransaction
        if (!base) return {}
        const current = normalizePixGridState(state.pixGridState)
        if (pixGridSnapshotsEqual(base, current)) return { pixGridHistoryTransaction: null }
        return {
          pixGridUndoStack: trimPixGridHistory([...state.pixGridUndoStack, base]),
          pixGridRedoStack: [],
          pixGridHistoryTransaction: null,
        }
      }),

      cancelPixGridHistoryTransaction: () => set(state => state.pixGridHistoryTransaction
        ? { pixGridState: ensurePixGridCanonicalPresetIntegrity(state.pixGridHistoryTransaction), pixGridHistoryTransaction: null }
        : {}),

      undoPixGridEdit: () => set(state => {
        const previous = state.pixGridUndoStack[state.pixGridUndoStack.length - 1]
        if (!previous) return {}
        const current = normalizePixGridState(state.pixGridState)
        const restored = ensurePixGridCanonicalPresetIntegrity({
          ...previous,
          authoringOverlayVisible: current.authoringOverlayVisible,
          editorTool: current.editorTool,
          editor: { ...previous.editor, zoom: current.editor.zoom, panX: current.editor.panX, panY: current.editor.panY },
        })
        return {
          pixGridState: restored,
          pixGridUndoStack: state.pixGridUndoStack.slice(0, -1),
          pixGridRedoStack: trimPixGridHistory([...state.pixGridRedoStack, current]),
          pixGridHistoryTransaction: null,
        }
      }),

      redoPixGridEdit: () => set(state => {
        const next = state.pixGridRedoStack[state.pixGridRedoStack.length - 1]
        if (!next) return {}
        const current = normalizePixGridState(state.pixGridState)
        const restored = ensurePixGridCanonicalPresetIntegrity({
          ...next,
          authoringOverlayVisible: current.authoringOverlayVisible,
          editorTool: current.editorTool,
          editor: { ...next.editor, zoom: current.editor.zoom, panX: current.editor.panX, panY: current.editor.panY },
        })
        return {
          pixGridState: restored,
          pixGridUndoStack: trimPixGridHistory([...state.pixGridUndoStack, current]),
          pixGridRedoStack: state.pixGridRedoStack.slice(0, -1),
          pixGridHistoryTransaction: null,
        }
      }),

      createPixGridDeck: (input) => {
        const state = get()
        const name = normalizePixGridDeckName(input.name)
        if (!name) {
          return pixGridDeckFailure({ code: 'invalid-name', message: 'Deck name is required.', path: 'name' })
        }
        if (findPixGridDeckNameConflict(state.pixGridDecks, name)) {
          return pixGridDeckFailure({
            code: 'duplicate-name',
            message: `A PixGrid Deck named "${name}" already exists.`,
            path: 'name',
          })
        }

        const normalized = createPixGridDeckDefinition({ ...input, name })
        if (!normalized.deck) {
          return pixGridDeckFailure(firstPixGridDeckValidationError(
            { code: 'invalid-deck', message: 'The PixGrid Deck could not be normalized.' },
            normalized.issues,
          ))
        }
        if (normalized.deck.items.some(item => !hasCanonicalPixGridDeckSource(item))) {
          return pixGridDeckSourceValidationFailure()
        }
        if (state.pixGridDecks.some(deck => deck.id === normalized.deck?.id)) {
          return pixGridDeckFailure({
            code: 'invalid-id',
            message: `A PixGrid Deck with ID "${normalized.deck.id}" already exists.`,
            path: 'id',
          })
        }

        const transition = buildPixGridDeckHistoryPatch(state, [...state.pixGridDecks, normalized.deck])
        writeReactPresetFavorites(transition.favoritePresetIds)
        set(transition.patch)
        return { ok: true, deckId: normalized.deck.id }
      },

      createPixGridDeckPreset: (deckId, readiness) => {
        const state = get()
        const current = state.pixGridDecks.find(deck => deck.id === deckId)
        if (!current) {
          return pixGridDeckFailure({
            code: 'deck-not-found',
            message: `PixGrid Deck "${deckId}" was not found.`,
            path: 'id',
          })
        }
        const enabledItemCount = current.items.filter(item => item.enabled).length
        if (
          !readiness.ready
          || readiness.deckId !== current.id
          || readiness.deckRevision !== current.revision
          || enabledItemCount < 2
          || readiness.enabledItemCount !== enabledItemCount
          || readiness.frameProgress < 1
          || readiness.transitionProgress < 1
          || readiness.errorCount !== 0
        ) {
          return pixGridDeckFailure({
            code: 'deck-not-ready',
            message: 'Every enabled Deck image and transition must be ready before creating a Scene.',
            path: 'readiness',
          })
        }
        if (current.presetCreated) return { ok: true, deckId }
        const nextDeck = normalizePixGridDeckDefinition({
          ...current,
          revision: current.revision,
          presetCreated: true,
        }).deck
        if (!nextDeck) {
          return pixGridDeckFailure({ code: 'invalid-deck', message: 'The PixGrid Deck Scene could not be created.' })
        }
        const nextDecks = state.pixGridDecks.map(deck => deck.id === deckId ? nextDeck : deck)
        const transition = buildPixGridDeckHistoryPatch(state, nextDecks)
        writeReactPresetFavorites(transition.favoritePresetIds)
        set(transition.patch)
        return { ok: true, deckId }
      },

      renamePixGridDeck: (deckId, name) => get().updatePixGridDeck(deckId, { name }),

      updatePixGridDeck: (deckId, patch) => {
        const state = get()
        const current = state.pixGridDecks.find(deck => deck.id === deckId)
        if (!current) {
          return pixGridDeckFailure({
            code: 'deck-not-found',
            message: `PixGrid Deck "${deckId}" was not found.`,
            path: 'id',
          })
        }

        const nextName = normalizePixGridDeckName(patch.name ?? current.name)
        if (!nextName) {
          return pixGridDeckFailure({ code: 'invalid-name', message: 'Deck name is required.', path: 'name' })
        }
        if (findPixGridDeckNameConflict(state.pixGridDecks, nextName, deckId)) {
          return pixGridDeckFailure({
            code: 'duplicate-name',
            message: `A PixGrid Deck named "${nextName}" already exists.`,
            path: 'name',
          })
        }

        const nextConfiguration = patch.configuration
          ? {
              ...current.configuration,
              ...patch.configuration,
              transitionPolicy: {
                ...current.configuration.transitionPolicy,
                ...patch.configuration.transitionPolicy,
              },
            }
          : current.configuration
        const normalized = normalizePixGridDeckDefinition({
          ...current,
          ...patch,
          id: current.id,
          name: nextName,
          revision: current.revision + 1,
          generatedPresetId: generatedPixGridDeckPresetId(current.id),
          items: patch.items ?? current.items,
          configuration: nextConfiguration,
        })
        if (!normalized.deck) {
          return pixGridDeckFailure(firstPixGridDeckValidationError(
            { code: 'invalid-deck', message: 'The PixGrid Deck update is invalid.' },
            normalized.issues,
          ))
        }

        if (patch.items && normalized.deck.items.some(item => (
          !isAllowedPixGridDeckSourceUpdate(item, current.items)
        ))) {
          return pixGridDeckSourceValidationFailure()
        }

        if (pixGridDeckCollectionsEqual(
          [current],
          [{ ...normalized.deck, revision: current.revision }],
        )) {
          return { ok: true, deckId }
        }

        const nextDecks = state.pixGridDecks.map(deck => deck.id === deckId ? normalized.deck! : deck)
        const transition = buildPixGridDeckHistoryPatch(state, nextDecks)
        writeReactPresetFavorites(transition.favoritePresetIds)
        set(transition.patch)
        return { ok: true, deckId }
      },

      deletePixGridDeck: (deckId) => {
        const state = get()
        const deletingDeck = state.pixGridDecks.find(deck => deck.id === deckId)
        if (!deletingDeck) {
          return pixGridDeckFailure({
            code: 'deck-not-found',
            message: `PixGrid Deck "${deckId}" was not found.`,
            path: 'id',
          })
        }
        const transition = buildPixGridDeckHistoryPatch(
          state,
          state.pixGridDecks.filter(deck => deck.id !== deckId),
        )
        writeReactPresetFavorites(transition.favoritePresetIds)
        set(transition.patch)
        return { ok: true, deckId }
      },

      replacePixGridDeckProject: (decks) => set(state => {
        const reconciled = buildPixGridDeckReconciliationPatch(state, decks, { refreshActiveDeckPreset: true })
        writeReactPresetFavorites(reconciled.favoritePresetIds)
        return {
          ...reconciled.patch,
          pixGridDeckProjectEpoch: state.pixGridDeckProjectEpoch + 1,
          pixGridDeckUndoStack: [],
          pixGridDeckRedoStack: [],
          pixGridDeckHistoryTransaction: null,
        }
      }),

      beginPixGridDeckHistoryTransaction: () => set(state => state.pixGridDeckHistoryTransaction
        ? {}
        : { pixGridDeckHistoryTransaction: capturePixGridDeckStateGraph(state) }),

      commitPixGridDeckHistoryTransaction: () => set(state => {
        const base = state.pixGridDeckHistoryTransaction
        if (!base) return {}
        const current = capturePixGridDeckStateGraph(state)
        if (pixGridDeckStateGraphSnapshotsEqual(base, current)) {
          return { pixGridDeckHistoryTransaction: null }
        }
        return {
          pixGridDeckUndoStack: trimPixGridDeckHistory([...state.pixGridDeckUndoStack, base]),
          pixGridDeckRedoStack: [],
          pixGridDeckHistoryTransaction: null,
        }
      }),

      cancelPixGridDeckHistoryTransaction: () => {
        const state = get()
        const base = state.pixGridDeckHistoryTransaction
        if (!base) return
        const restored = buildPixGridDeckSnapshotRestorePatch(state, base)
        writeReactPresetFavorites(restored.favoritePresetIds)
        set({ ...restored.patch, pixGridDeckHistoryTransaction: null })
      },

      undoPixGridDeckEdit: () => {
        const state = get()
        const previous = state.pixGridDeckUndoStack[state.pixGridDeckUndoStack.length - 1]
        if (!previous) return
        const current = capturePixGridDeckStateGraph(state)
        const restored = buildPixGridDeckSnapshotRestorePatch(state, previous)
        writeReactPresetFavorites(restored.favoritePresetIds)
        set({
          ...restored.patch,
          pixGridDeckUndoStack: state.pixGridDeckUndoStack.slice(0, -1),
          pixGridDeckRedoStack: trimPixGridDeckHistory([...state.pixGridDeckRedoStack, current]),
          pixGridDeckHistoryTransaction: null,
        })
      },

      redoPixGridDeckEdit: () => {
        const state = get()
        const next = state.pixGridDeckRedoStack[state.pixGridDeckRedoStack.length - 1]
        if (!next) return
        const current = capturePixGridDeckStateGraph(state)
        const restored = buildPixGridDeckSnapshotRestorePatch(state, next)
        writeReactPresetFavorites(restored.favoritePresetIds)
        set({
          ...restored.patch,
          pixGridDeckUndoStack: trimPixGridDeckHistory([...state.pixGridDeckUndoStack, current]),
          pixGridDeckRedoStack: state.pixGridDeckRedoStack.slice(0, -1),
          pixGridDeckHistoryTransaction: null,
        })
      },

      setCinematicConfigForPreset: (presetId, config) =>
        set((state) => {
          const preset = state.reactPresets.find(candidate => candidate.id === presetId && candidate.engine === 'cinematicPortal')
          if (!preset) return {}
          const normalized = normalizeCinematicWorldConfig(config)
          const previous = resolveCinematicConfigForPreset(preset, state.cinematicConfigsByPresetId)
          const worldChanged = state.activeReactPresetId === presetId && previous?.worldMode !== normalized.worldMode
          const { [presetId]: _previousOverride, ...otherOverrides } = state.cinematicConfigsByPresetId
          void _previousOverride
          const baseConfig = resolveCinematicPresetBaseConfig(preset)
          const exactPresetValues = resolveCinematicPresetProvenance(preset, normalized).status === 'exact'
          return {
            cinematicConfigsByPresetId: exactPresetValues && baseConfig
              ? otherOverrides
              : { ...otherOverrides, [presetId]: normalized },
            ...(worldChanged ? clearPerformanceActionPatch() : {}),
          }
        }),

      clearCinematicConfigForPreset: (presetId) =>
        set((state) => {
          const preset = state.reactPresets.find(candidate => candidate.id === presetId && candidate.engine === 'cinematicPortal')
          const previous = resolveCinematicConfigForPreset(preset, state.cinematicConfigsByPresetId)
          const { [presetId]: _removed, ...rest } = state.cinematicConfigsByPresetId
          void _removed
          const next = resolveCinematicConfigForPreset(preset, rest)
          const worldChanged = state.activeReactPresetId === presetId && previous?.worldMode !== next?.worldMode
          return {
            cinematicConfigsByPresetId: rest,
            ...(worldChanged ? clearPerformanceActionPatch() : {}),
          }
        }),

      setCinematicSeedLocked: (presetId, locked) =>
        set((state) => state.reactPresets.some(preset => preset.id === presetId && preset.engine === 'cinematicPortal')
          ? {
              cinematicSeedLocksByPresetId: {
                ...state.cinematicSeedLocksByPresetId,
                [presetId]: locked,
              },
            }
          : {}),

      setCinematicWorldsUiMode: (mode) => set({ cinematicWorldsUiMode: mode }),

      setCanvasOrchestrationSettings: (patch) => set((state) => {
        const legacyPoolPatch = Object.prototype.hasOwnProperty.call(patch, 'mediaPoolIds')
          ? upsertCanvasCompatibilityPool(
              state.canvasOrchestrationSettings.mediaPools,
              state.canvasOrchestrationSettings.activeMediaPoolId,
              patch.mediaPoolIds,
            )
          : null
        const canonicalPatch = legacyPoolPatch
          ? {
              ...patch,
              mediaPools: legacyPoolPatch.mediaPools,
              activeMediaPoolId: legacyPoolPatch.activeMediaPoolId,
            }
          : patch
        const poolChanged = Object.prototype.hasOwnProperty.call(patch, 'mediaPoolIds')
          || Object.prototype.hasOwnProperty.call(patch, 'mediaPools')
          || Object.prototype.hasOwnProperty.call(patch, 'activeMediaPoolId')
          || Object.prototype.hasOwnProperty.call(patch, 'mediaRolesById')
          || Object.prototype.hasOwnProperty.call(patch, 'mediaLocksByLayer')
        const hasExplicitRenderMode = Object.prototype.hasOwnProperty.call(patch, 'renderMode')
        const hasExplicitEnabled = Object.prototype.hasOwnProperty.call(patch, 'enabled')
        const renderMode = hasExplicitRenderMode
          ? patch.renderMode
          : hasExplicitEnabled
            ? patch.enabled === true
              ? 'performance'
              : state.canvasOrchestrationSettings.renderMode === 'performance'
                ? state.canvasOrchestrationSettings.authoredLayers.length > 0
                  ? 'layers'
                  : 'single'
                : state.canvasOrchestrationSettings.renderMode
            : state.canvasOrchestrationSettings.renderMode
        let canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          ...canonicalPatch,
          renderMode,
          poolRevision: poolChanged
            ? state.canvasOrchestrationSettings.poolRevision + 1
            : patch.poolRevision ?? state.canvasOrchestrationSettings.poolRevision,
        })
        if (canvasOrchestrationSettings.renderMode === 'single' && state.activeCanvasMediaId) {
          canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
            ...canvasOrchestrationSettings,
            primaryLayer: retargetCanvasPrimaryLayerForMedia(canvasOrchestrationSettings, state.activeCanvasMediaId),
          })
        }
        return {
          canvasOrchestrationSettings,
          cinema2Workspace: reconcileCinema2PoolReferences(state.cinema2Workspace, canvasOrchestrationSettings.mediaPools),
          selectedCanvasLayerId: canvasOrchestrationSettings.authoredLayers.some(layer => layer.id === state.selectedCanvasLayerId)
            ? state.selectedCanvasLayerId
            : null,
          canvasControlScope: normalizeCanvasControlScope(state.canvasControlScope, canvasOrchestrationSettings.authoredLayers),
        }
      }),

      addCanvasAuthoredLayer: (mediaId, options) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'invalid-media-id',
          message: 'Choose a valid media item before adding a CANVAS layer.',
        }
        set((state) => {
          const id = typeof mediaId === 'string' ? mediaId.trim() : ''
          if (!id) return {}
          const current = normalizeCanvasAuthoredLayers(state.canvasOrchestrationSettings.authoredLayers)
          const activeMediaId = typeof state.activeCanvasMediaId === 'string'
            ? state.activeCanvasMediaId.trim()
            : ''
          const preserveActiveSource = options?.preserveActiveSource === true
            && state.canvasOrchestrationSettings.renderMode === 'single'
          if (!preserveActiveSource && current.length >= MAX_CANVAS_STORED_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: 'CANVAS authored layer storage is full. Remove a layer before adding another.',
            }
            return {}
          }
          const ownership = options?.ownership === 'automatic' ? 'automatic' : 'manual'
          const layer: CanvasAuthoredLayer = {
            id: createCanvasAuthoringIdentity('layer'),
            mediaId: id,
            effects: [],
            order: current.length,
            enabled: options?.enabled !== false,
            solo: options?.solo === true,
            ownership,
            pinned: typeof options?.pinned === 'boolean' ? options.pinned : ownership === 'manual',
          }

          let orderedBase = preserveActiveSource ? [] : current
          let promotedPrimaryId: string | null = null
          if (preserveActiveSource && activeMediaId) {
            const primaryOwner = resolveCanvasPrimaryLayer(
              state.canvasOrchestrationSettings.primaryLayer,
              current,
            )
            if (primaryOwner?.mediaId === activeMediaId) {
              const authoredPrimaryIndex = current.findIndex(existing => existing.id === primaryOwner.id)
              orderedBase = authoredPrimaryIndex >= 0
                ? [current[authoredPrimaryIndex]]
                : [{ ...primaryOwner, order: 0 }]
              promotedPrimaryId = primaryOwner.id
            } else {
              const activeLayerIndex = current.findIndex(existing => existing.mediaId === activeMediaId)
              if (activeLayerIndex >= 0) {
                const activeLayer = current[activeLayerIndex]
                orderedBase = [activeLayer]
                promotedPrimaryId = activeLayer.id
              } else {
                const fallbackPrimary = createDetachedCanvasPrimaryLayer(activeMediaId)
                orderedBase = [fallbackPrimary]
                promotedPrimaryId = fallbackPrimary.id
              }
            }
          }

          let nextLayers = [...orderedBase, layer]
            .map((candidate, order) => ({ ...candidate, order }))
          if (layer.solo) {
            nextLayers = setCanvasAuthoredLayerSoloState(nextLayers, layer.id, true) ?? nextLayers
          }
          if (resolveCanvasEffectiveAuthoredLayers(nextLayers).length > MAX_CANVAS_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: `CANVAS supports up to ${MAX_CANVAS_AUTHORED_LAYERS} active media items. Disable or solo a layer before adding another.`,
            }
            return {}
          }
          result = { ok: true, layer: nextLayers.find(candidate => candidate.id === layer.id) ?? layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              renderMode: 'layers',
              authoredLayers: nextLayers,
              primaryLayer: promotedPrimaryId
                ? { kind: 'authored', layerId: promotedPrimaryId }
                : state.canvasOrchestrationSettings.primaryLayer,
            }),
            selectedCanvasLayerId: layer.id,
            canvasControlScope: normalizeCanvasControlScope({ kind: 'layer', layerId: layer.id }, nextLayers),
          }
        })
        return result
      },

      getCanvasPrimaryLayer: () => {
        const state = get()
        return resolveCanvasPrimaryLayer(
          state.canvasOrchestrationSettings.primaryLayer,
          state.canvasOrchestrationSettings.authoredLayers,
        )
      },

      getAvailableCanvasLayerEffects: (layerId) => {
        const state = get()
        return getAvailableCanvasLayerEffects(
          state.canvasOrchestrationSettings.authoredLayers,
          state.canvasOrchestrationSettings.primaryLayer,
          layerId,
        )
      },

      addCanvasLayerEffect: (layerId, effectId) => {
        let result: CanvasLayerEffectMutationResult = { ok: false, code: 'layer-not-found' }
        set((state) => {
          const mutation = addCanvasLayerEffectState(
            state.canvasOrchestrationSettings.authoredLayers,
            state.canvasOrchestrationSettings.primaryLayer,
            layerId,
            effectId,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
              primaryLayer: mutation.primaryLayer,
            }),
          }
        })
        return result
      },

      setCanvasLayerEffect: (layerId, index, effectId) => {
        let result: CanvasLayerEffectMutationResult = { ok: false, code: 'layer-not-found' }
        set((state) => {
          const mutation = setCanvasLayerEffectState(
            state.canvasOrchestrationSettings.authoredLayers,
            state.canvasOrchestrationSettings.primaryLayer,
            layerId,
            index,
            effectId,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
              primaryLayer: mutation.primaryLayer,
            }),
          }
        })
        return result
      },

      removeCanvasLayerEffect: (layerId, effectId) => {
        let result: CanvasLayerEffectMutationResult = { ok: false, code: 'layer-not-found' }
        set((state) => {
          const mutation = removeCanvasLayerEffectState(
            state.canvasOrchestrationSettings.authoredLayers,
            state.canvasOrchestrationSettings.primaryLayer,
            layerId,
            effectId,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
              primaryLayer: mutation.primaryLayer,
            }),
          }
        })
        return result
      },

      removeCanvasLayerEffectAt: (layerId, index) => {
        let result: CanvasLayerEffectMutationResult = { ok: false, code: 'layer-not-found' }
        set((state) => {
          const mutation = removeCanvasLayerEffectAtState(
            state.canvasOrchestrationSettings.authoredLayers,
            state.canvasOrchestrationSettings.primaryLayer,
            layerId,
            index,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
              primaryLayer: mutation.primaryLayer,
            }),
          }
        })
        return result
      },

      clearCanvasLayerEffects: (layerId) => {
        let result: CanvasLayerEffectMutationResult = { ok: false, code: 'layer-not-found' }
        set((state) => {
          const mutation = clearCanvasLayerEffectsState(
            state.canvasOrchestrationSettings.authoredLayers,
            state.canvasOrchestrationSettings.primaryLayer,
            layerId,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
              primaryLayer: mutation.primaryLayer,
            }),
          }
        })
        return result
      },

      updateCanvasAuthoredLayer: (layerId, patch) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const current = normalizeCanvasAuthoredLayers(state.canvasOrchestrationSettings.authoredLayers)
          const index = current.findIndex(layer => layer.id === layerId)
          if (index < 0) return {}
          const existing = current[index]
          const nextMediaId = Object.prototype.hasOwnProperty.call(patch, 'mediaId')
            ? typeof patch.mediaId === 'string' ? patch.mediaId.trim() : ''
            : existing.mediaId
          if (!nextMediaId) {
            result = {
              ok: false,
              code: 'invalid-media-id',
              message: 'A CANVAS layer must reference a valid media item.',
            }
            return {}
          }
          const ownership = patch.ownership === 'automatic'
            ? 'automatic'
            : patch.ownership === 'manual'
              ? 'manual'
              : existing.ownership
          const updated: CanvasAuthoredLayer = {
            ...existing,
            mediaId: nextMediaId,
            enabled: typeof patch.enabled === 'boolean' ? patch.enabled : existing.enabled,
            solo: typeof patch.solo === 'boolean' ? patch.solo : existing.solo,
            ownership,
            pinned: typeof patch.pinned === 'boolean' ? patch.pinned : existing.pinned,
          }
          let authoredLayers = [...current]
          authoredLayers[index] = updated
          if (patch.solo === true) {
            authoredLayers = setCanvasAuthoredLayerSoloState(authoredLayers, layerId, true) ?? authoredLayers
          }
          if (resolveCanvasEffectiveAuthoredLayers(authoredLayers).length > MAX_CANVAS_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: `CANVAS supports up to ${MAX_CANVAS_AUTHORED_LAYERS} active media items. Disable or solo another layer first.`,
            }
            return {}
          }
          result = { ok: true, layer: authoredLayers.find(layer => layer.id === layerId) ?? updated }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              renderMode: 'layers',
              authoredLayers,
            }),
            // `enabled` toggling can cross the two-enabled-layer threshold that
            // gates layer Engine scope -- re-validate rather than leave a stale
            // scope pointed at a target that's no longer eligible.
            canvasControlScope: normalizeCanvasControlScope(state.canvasControlScope, authoredLayers),
          }
        })
        return result
      },

      reorderCanvasAuthoredLayer: (layerId, targetIndex) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const current = normalizeCanvasAuthoredLayers(state.canvasOrchestrationSettings.authoredLayers)
          const existing = current.find(layer => layer.id === layerId)
          if (!existing) return {}
          if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= current.length) {
            result = {
              ok: false,
              code: 'invalid-order',
              message: 'Choose a valid CANVAS layer position.',
            }
            return {}
          }
          const authoredLayers = reorderCanvasAuthoredLayers(current, layerId, targetIndex)
          if (!authoredLayers) return {}
          const moved = authoredLayers.find(layer => layer.id === layerId) ?? existing
          result = { ok: true, layer: moved }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              renderMode: 'layers',
              authoredLayers,
            }),
          }
        })
        return result
      },

      duplicateCanvasAuthoredLayer: (layerId) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const current = normalizeCanvasAuthoredLayers(state.canvasOrchestrationSettings.authoredLayers)
          const sourceIndex = current.findIndex(layer => layer.id === layerId)
          if (sourceIndex < 0) return {}
          if (current.length >= MAX_CANVAS_STORED_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: 'CANVAS authored layer storage is full. Remove a layer before duplicating another.',
            }
            return {}
          }
          const duplicate: CanvasAuthoredLayer = {
            ...current[sourceIndex],
            id: createCanvasAuthoringIdentity('layer'),
            order: sourceIndex + 1,
          }
          const authoredLayers = [
            ...current.slice(0, sourceIndex + 1),
            duplicate,
            ...current.slice(sourceIndex + 1),
          ].map((layer, order) => ({ ...layer, order }))
          const canonicalLayers = current[sourceIndex].solo
            ? setCanvasAuthoredLayerSoloState(authoredLayers, duplicate.id, true) ?? authoredLayers
            : authoredLayers
          if (resolveCanvasEffectiveAuthoredLayers(canonicalLayers).length > MAX_CANVAS_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: `CANVAS supports up to ${MAX_CANVAS_AUTHORED_LAYERS} active media items. Disable or solo a layer before duplicating another.`,
            }
            return {}
          }
          result = { ok: true, layer: canonicalLayers.find(layer => layer.id === duplicate.id) ?? duplicate }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              renderMode: 'layers',
              authoredLayers: canonicalLayers,
            }),
            selectedCanvasLayerId: duplicate.id,
            canvasControlScope: normalizeCanvasControlScope({ kind: 'layer', layerId: duplicate.id }, canonicalLayers),
          }
        })
        return result
      },

      removeCanvasAuthoredLayer: (layerId) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const current = normalizeCanvasAuthoredLayers(state.canvasOrchestrationSettings.authoredLayers)
          const removed = current.find(layer => layer.id === layerId)
          if (!removed) return {}
          const authoredLayers = current
            .filter(layer => layer.id !== layerId)
            .map((layer, order) => ({ ...layer, order }))
          const removedIndex = current.findIndex(layer => layer.id === layerId)
          const fallbackSelection = authoredLayers[removedIndex]?.id
            ?? authoredLayers[removedIndex - 1]?.id
            ?? authoredLayers[0]?.id
            ?? null
          result = { ok: true, layer: removed }
          let canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
            ...state.canvasOrchestrationSettings,
            renderMode: authoredLayers.length > 0 ? 'layers' : 'single',
            authoredLayers,
          })
          if (canvasOrchestrationSettings.renderMode === 'single') {
            canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
              ...canvasOrchestrationSettings,
              primaryLayer: retargetCanvasPrimaryLayerForMedia(canvasOrchestrationSettings, state.activeCanvasMediaId),
            })
          }
          const nextSelectedCanvasLayerId = state.selectedCanvasLayerId === layerId
            ? fallbackSelection
            : state.selectedCanvasLayerId
          return {
            canvasOrchestrationSettings,
            selectedCanvasLayerId: nextSelectedCanvasLayerId,
            // If the removed layer was the scope target, follow the same
            // fallback selection uses; otherwise just re-validate the
            // existing scope against the now-smaller layer collection.
            canvasControlScope: normalizeCanvasControlScope(
              state.canvasControlScope.kind === 'layer' && state.canvasControlScope.layerId === layerId
                ? (nextSelectedCanvasLayerId ? { kind: 'layer', layerId: nextSelectedCanvasLayerId } : { kind: 'canvas' })
                : state.canvasControlScope,
              authoredLayers,
            ),
          }
        })
        return result
      },

      setSelectedCanvasLayer: (layerId) => set((state) => {
        const selectedCanvasLayerId = layerId != null
          && state.canvasOrchestrationSettings.authoredLayers.some(layer => layer.id === layerId)
          ? layerId
          : null
        return {
          selectedCanvasLayerId,
          ...(selectedCanvasLayerId
            ? {
                canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
                  ...state.canvasOrchestrationSettings,
                  renderMode: 'layers',
                }),
              }
            : {}),
        }
      }),

      setCanvasAuthoredLayerSolo: (layerId, solo) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const authoredLayers = setCanvasAuthoredLayerSoloState(
            state.canvasOrchestrationSettings.authoredLayers,
            layerId,
            solo,
          )
          if (!authoredLayers) return {}
          const layer = authoredLayers.find(candidate => candidate.id === layerId)
          if (!layer) return {}
          if (resolveCanvasEffectiveAuthoredLayers(authoredLayers).length > MAX_CANVAS_AUTHORED_LAYERS) {
            result = {
              ok: false,
              code: 'layer-limit-reached',
              message: `CANVAS supports up to ${MAX_CANVAS_AUTHORED_LAYERS} active media items. Disable another layer before leaving Solo.`,
            }
            return {}
          }
          result = { ok: true, layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              renderMode: 'layers',
              authoredLayers,
            }),
          }
        })
        return result
      },

      setCanvasControlScope: (scope) => set((state) => {
        const authoredLayers = state.canvasOrchestrationSettings.authoredLayers
        // Canvas becomes locked/disabled from selection while any layer
        // carries an Engine override -- reject the transition rather than
        // silently normalizing it away, so a caller can tell the difference
        // between "already canvas" and "refused because locked".
        if (scope.kind === 'canvas' && hasAnyCanvasLayerEngineOverrides(authoredLayers)) return {}
        return { canvasControlScope: normalizeCanvasControlScope(scope, authoredLayers) }
      }),

      updateCanvasLayerEngineOverrides: (layerId, patch) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const mutation = updateCanvasLayerEngineOverridesState(
            state.canvasOrchestrationSettings.authoredLayers,
            layerId,
            patch,
          )
          if (!mutation.ok) {
            result = { ok: false, code: mutation.code, message: canvasLayerEngineOverrideFailureMessage(mutation.code) }
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
            }),
          }
        })
        return result
      },

      resetCanvasLayerEngineOverrides: (layerId) => {
        let result: CanvasLayerMutationResult = {
          ok: false,
          code: 'layer-not-found',
          message: 'That CANVAS layer is no longer available.',
        }
        set((state) => {
          const mutation = resetCanvasLayerEngineOverridesState(state.canvasOrchestrationSettings.authoredLayers, layerId)
          if (!mutation.ok) {
            result = { ok: false, code: mutation.code, message: canvasLayerEngineOverrideFailureMessage(mutation.code) }
            return {}
          }
          result = { ok: true, layer: mutation.layer }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              authoredLayers: mutation.authoredLayers,
            }),
          }
        })
        return result
      },

      resetAllCanvasLayerEngineOverrides: () => set((state) => ({
        canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          authoredLayers: resetAllCanvasLayerEngineOverridesState(state.canvasOrchestrationSettings.authoredLayers),
        }),
      })),

      createCanvasMediaPool: (name) => {
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'invalid-pool-name',
          message: 'Enter a name for the CANVAS Media Pool.',
        }
        set((state) => {
          const normalizedName = normalizeCanvasMediaPoolName(name)
          if (!normalizedName) return {}
          const current = normalizeCanvasMediaPools(state.canvasOrchestrationSettings.mediaPools)
          if (!isCanvasMediaPoolNameAvailable(current, normalizedName)) {
            result = {
              ok: false,
              code: 'pool-name-conflict',
              message: `A CANVAS Media Pool named "${normalizedName}" already exists.`,
            }
            return {}
          }
          if (current.length >= MAX_CANVAS_MEDIA_POOLS) {
            result = {
              ok: false,
              code: 'pool-limit-reached',
              message: 'The CANVAS project already contains the maximum number of Media Pools.',
            }
            return {}
          }
          const pool = { id: createCanvasAuthoringIdentity('pool'), name: normalizedName, mediaIds: [], textItems: [] }
          result = { ok: true, pool }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: [...current, pool],
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      renameCanvasMediaPool: (poolId, name) => {
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'pool-not-found',
          message: 'That CANVAS Media Pool is no longer available.',
        }
        set((state) => {
          const normalizedName = normalizeCanvasMediaPoolName(name)
          if (!normalizedName) {
            result = {
              ok: false,
              code: 'invalid-pool-name',
              message: 'Enter a name for the CANVAS Media Pool.',
            }
            return {}
          }
          const current = normalizeCanvasMediaPools(state.canvasOrchestrationSettings.mediaPools)
          const index = current.findIndex(pool => pool.id === poolId)
          if (index < 0) return {}
          if (!isCanvasMediaPoolNameAvailable(current, normalizedName, poolId)) {
            result = {
              ok: false,
              code: 'pool-name-conflict',
              message: `A CANVAS Media Pool named "${normalizedName}" already exists.`,
            }
            return {}
          }
          const pool = { ...current[index], name: normalizedName }
          result = { ok: true, pool }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: current.map((candidate, candidateIndex) => candidateIndex === index ? pool : candidate),
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      deleteCanvasMediaPool: (poolId) => {
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'pool-not-found',
          message: 'That CANVAS Media Pool is no longer available.',
        }
        set((state) => {
          const current = normalizeCanvasMediaPools(state.canvasOrchestrationSettings.mediaPools)
          const removed = current.find(pool => pool.id === poolId)
          if (!removed) return {}
          result = { ok: true, pool: removed }
          return {
            cinema2Workspace: reconcileCinema2PoolReferences(state.cinema2Workspace, current.filter(pool => pool.id !== poolId)),
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: current.filter(pool => pool.id !== poolId),
              activeMediaPoolId: state.canvasOrchestrationSettings.activeMediaPoolId === poolId
                ? null
                : state.canvasOrchestrationSettings.activeMediaPoolId,
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      setActiveCanvasMediaPool: (poolId) => {
        if (poolId === null) {
          set((state) => state.canvasOrchestrationSettings.activeMediaPoolId === null
            ? {}
            : {
                canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
                  ...state.canvasOrchestrationSettings,
                  activeMediaPoolId: null,
                  poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
                }),
              })
          return null
        }
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'pool-not-found',
          message: 'That CANVAS Media Pool is no longer available.',
        }
        set((state) => {
          const pool = state.canvasOrchestrationSettings.mediaPools.find(candidate => candidate.id === poolId)
          if (!pool) return {}
          result = { ok: true, pool }
          if (state.canvasOrchestrationSettings.activeMediaPoolId === poolId) return {}
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              activeMediaPoolId: poolId,
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      addCanvasMediaToPool: (poolId, mediaId) => {
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'pool-not-found',
          message: 'That CANVAS Media Pool is no longer available.',
        }
        set((state) => {
          const id = typeof mediaId === 'string' ? mediaId.trim() : ''
          if (!id) {
            result = {
              ok: false,
              code: 'invalid-media-id',
              message: 'Choose a valid media item before adding it to a CANVAS Media Pool.',
            }
            return {}
          }
          const current = normalizeCanvasMediaPools(state.canvasOrchestrationSettings.mediaPools)
          const index = current.findIndex(pool => pool.id === poolId)
          if (index < 0) return {}
          const existing = current[index]
          const pool = existing.mediaIds.includes(id)
            ? existing
            : { ...existing, mediaIds: normalizeCanvasMediaIds([...existing.mediaIds, id]) }
          result = { ok: true, pool }
          if (pool === existing) return {}
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: current.map((candidate, candidateIndex) => candidateIndex === index ? pool : candidate),
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      addCanvasPoolText: (poolId, text) => {
        let result: CanvasMediaPoolMutationResult = { ok: false, code: 'pool-not-found', message: 'That CANVAS Media Pool is no longer available.' }
        set((state) => {
          const mutation = addCanvasPoolTextItemState(
            state.canvasOrchestrationSettings.mediaPools,
            poolId,
            createCanvasAuthoringIdentity('text'),
            text,
          )
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, pool: mutation.pool }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: mutation.pools,
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      updateCanvasPoolText: (poolId, textId, text) => {
        let result: CanvasMediaPoolMutationResult = { ok: false, code: 'pool-not-found', message: 'That CANVAS Media Pool is no longer available.' }
        set((state) => {
          const mutation = updateCanvasPoolTextItemState(state.canvasOrchestrationSettings.mediaPools, poolId, textId, text)
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, pool: mutation.pool }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: mutation.pools,
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      removeCanvasPoolText: (poolId, textId) => {
        let result: CanvasMediaPoolMutationResult = { ok: false, code: 'pool-not-found', message: 'That CANVAS Media Pool is no longer available.' }
        set((state) => {
          const mutation = removeCanvasPoolTextItemState(state.canvasOrchestrationSettings.mediaPools, poolId, textId)
          if (!mutation.ok) {
            result = mutation
            return {}
          }
          result = { ok: true, pool: mutation.pool }
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: mutation.pools,
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      removeCanvasMediaFromPool: (poolId, mediaId) => {
        let result: CanvasMediaPoolMutationResult = {
          ok: false,
          code: 'pool-not-found',
          message: 'That CANVAS Media Pool is no longer available.',
        }
        set((state) => {
          const id = typeof mediaId === 'string' ? mediaId.trim() : ''
          if (!id) {
            result = {
              ok: false,
              code: 'invalid-media-id',
              message: 'Choose a valid media item before removing it from a CANVAS Media Pool.',
            }
            return {}
          }
          const current = normalizeCanvasMediaPools(state.canvasOrchestrationSettings.mediaPools)
          const index = current.findIndex(pool => pool.id === poolId)
          if (index < 0) return {}
          const existing = current[index]
          const mediaIds = existing.mediaIds.filter(candidate => candidate !== id)
          const pool = mediaIds.length === existing.mediaIds.length ? existing : { ...existing, mediaIds }
          result = { ok: true, pool }
          if (pool === existing) return {}
          return {
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              mediaPools: current.map((candidate, candidateIndex) => candidateIndex === index ? pool : candidate),
              poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
            }),
          }
        })
        return result
      },

      toggleCanvasMediaPoolItem: (mediaId, selected) => set((state) => {
        if (typeof mediaId !== 'string' || !mediaId.trim()) return {}
        const id = mediaId.trim()
        const currentIds = state.canvasOrchestrationSettings.mediaPoolIds
        const shouldInclude = selected ?? !currentIds.includes(id)
        const nextIds = shouldInclude
          ? normalizeCanvasMediaIds([...currentIds, id])
          : currentIds.filter(candidate => candidate !== id)
        if (nextIds.length === currentIds.length && nextIds.every((candidate, index) => candidate === currentIds[index])) return {}
        const compatibility = upsertCanvasCompatibilityPool(
          state.canvasOrchestrationSettings.mediaPools,
          state.canvasOrchestrationSettings.activeMediaPoolId,
          nextIds,
        )
        return {
          canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
            ...state.canvasOrchestrationSettings,
            mediaPools: compatibility.mediaPools,
            activeMediaPoolId: compatibility.activeMediaPoolId,
            poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
          }),
        }
      }),

      setCanvasMediaRoles: (mediaId, roles) => set((state) => {
        if (typeof mediaId !== 'string' || !mediaId.trim()) return {}
        const id = mediaId.trim()
        const validRoles = [...new Set(roles.filter((role): role is CanvasMediaRole => CANVAS_MEDIA_ROLES.includes(role)))]
        return {
          canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
            ...state.canvasOrchestrationSettings,
            mediaRolesById: {
              ...state.canvasOrchestrationSettings.mediaRolesById,
              [id]: validRoles,
            },
            poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
          }),
        }
      }),

      setCanvasLayerLock: (role, locked) => set((state) => ({
        canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          layerLocks: {
            ...state.canvasOrchestrationSettings.layerLocks,
            [role]: locked,
          },
        }),
      })),

      setCanvasOrchestrationEditingLayerRole: (role) => set({ canvasOrchestrationEditingLayerRole: role }),

      setCanvasMediaLock: (role, mediaId) => set((state) => {
        const nextLocks = { ...state.canvasOrchestrationSettings.mediaLocksByLayer }
        if (typeof mediaId === 'string' && mediaId.trim()) nextLocks[role] = mediaId.trim()
        else delete nextLocks[role]
        return {
          canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
            ...state.canvasOrchestrationSettings,
            mediaLocksByLayer: nextLocks,
            poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
          }),
        }
      }),

      setCanvasOrchestrationLock: (lock, locked) => set((state) => ({
        canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          globalLocks: {
            ...state.canvasOrchestrationSettings.globalLocks,
            [lock]: locked,
          },
        }),
      })),

      resetCanvasOrchestration: () => set((state) => ({
        canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
          ...DEFAULT_CANVAS_ORCHESTRATION_SETTINGS,
          authoredLayers: state.canvasOrchestrationSettings.authoredLayers,
          primaryLayer: state.canvasOrchestrationSettings.primaryLayer,
          mediaPools: state.canvasOrchestrationSettings.mediaPools,
          activeMediaPoolId: state.canvasOrchestrationSettings.activeMediaPoolId,
          mediaRolesById: state.canvasOrchestrationSettings.mediaRolesById,
          poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
        }),
      })),

      setCanvasEngineSettings: (patch) => set((state) => {
        const canvasEngineSettings = normalizeCanvasEngineSettings({
          ...state.canvasEngineSettings,
          ...patch,
        })
        const patchesMediaIdentity = 'selectedMediaId' in patch
          || 'mediaIds' in patch
          || 'manualMediaOverrideId' in patch

        return {
          ...(patchesMediaIdentity
            ? repairCanvasRuntimeState({ ...state, canvasEngineSettings })
            : { canvasEngineSettings }),
          canvasPresetOverride: patch.autoSelectEnabled === false && state.canvasPresetOverride?.source === 'auto'
            ? null
            : state.canvasPresetOverride,
        }
      }),

      resetCanvasEngineSettings: () => set((state) => {
        revokeCanvasMediaObjectUrls(state.canvasMediaItems)
        return {
          canvasEngineSettings: { ...DEFAULT_CANVAS_ENGINE_SETTINGS },
          canvasMediaItems: [],
          canvasMediaTimingById: {},
          selectedCanvasMediaId: null,
          activeCanvasMediaId: null,
          selectedCanvasPresetId: DEFAULT_CANVAS_PRESET_ID,
          canvasPresetSettings: { ...DEFAULT_CANVAS_PRESET_SETTINGS },
          canvasPresetOverride: DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
          cinema2Workspace: reconcileCinema2PoolReferences(state.cinema2Workspace, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.mediaPools),
          canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(DEFAULT_CANVAS_ORCHESTRATION_SETTINGS),
          selectedCanvasLayerId: null,
          canvasControlScope: { kind: 'canvas' },
          canvasOrchestrationEditingLayerRole: 'hero',
          canvasVideoRestartRevision: state.canvasVideoRestartRevision + 1,
        }
      }),

      setCanvasAutoSelectEnabled: (enabled) => set((state) => {
        const enablingAutoSelect = enabled && !state.canvasEngineSettings.autoSelectEnabled
        return {
          canvasEngineSettings: normalizeCanvasEngineSettings({
            ...state.canvasEngineSettings,
            autoSelectEnabled: enabled,
          }),
          canvasPresetOverride: enablingAutoSelect && state.canvasPresetOverride?.source === 'manual'
            ? null
            : !enabled && state.canvasPresetOverride?.source === 'auto'
              ? null
              : state.canvasPresetOverride,
        }
      }),

      applyCanvasAutoSelection: ({ presetId, mediaId, label }) => set((state) => {
        if (!state.canvasEngineSettings.autoSelectEnabled) return {}

        const manualPresetOverrideActive = state.canvasPresetOverride?.source === 'manual'
        const preset = !manualPresetOverrideActive && presetId
          ? CANVAS_PRESET_BY_ID[presetId] ?? CANVAS_PRESET_BY_ID[DEFAULT_CANVAS_PRESET_ID]
          : null
        const manualMediaOverrideId = state.canvasEngineSettings.manualMediaOverrideId
        const manualMediaOverrideValid = typeof manualMediaOverrideId === 'string' && manualMediaOverrideId.trim().length > 0
        const nextMediaId = manualMediaOverrideValid
          ? state.activeCanvasMediaId
          : typeof mediaId === 'string' && mediaId.trim().length > 0
            ? mediaId
            : state.activeCanvasMediaId
        const mediaChanged = Boolean(!manualMediaOverrideValid && nextMediaId && nextMediaId !== state.activeCanvasMediaId)
        const mediaPatch = mediaChanged && nextMediaId
          ? {
              selectedCanvasMediaId: nextMediaId,
              activeCanvasMediaId: nextMediaId,
              canvasEngineSettings: normalizeCanvasEngineSettings({
                ...state.canvasEngineSettings,
                selectedMediaId: nextMediaId,
                mediaIds: uniqueCanvasMediaIds([...state.canvasEngineSettings.mediaIds, nextMediaId]),
                rotation: 0,
              }),
            }
          : {}

        const nextLabel = label ?? 'Auto-selected scene'
        const presetChanged = Boolean(
          preset && (
            state.selectedCanvasPresetId !== preset.id ||
            state.canvasPresetOverride?.source !== 'auto' ||
            state.canvasPresetOverride.label !== nextLabel
          ),
        )

        if (!presetChanged && !mediaChanged) return {}

        const primaryLayerPatch = mediaChanged && nextMediaId && state.canvasOrchestrationSettings.renderMode === 'single'
          ? {
              canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings({
                ...state.canvasOrchestrationSettings,
                primaryLayer: retargetCanvasPrimaryLayerForMedia(state.canvasOrchestrationSettings, nextMediaId),
              }),
            }
          : {}

        return {
          ...(preset
            ? {
                selectedCanvasPresetId: preset.id,
                canvasPresetSettings: normalizeCanvasPresetSettings(preset.settings),
                canvasPresetOverride: {
                  source: 'auto' as const,
                  presetId: preset.id,
                  label: nextLabel,
                },
              }
            : {}),
          ...mediaPatch,
          ...primaryLayerPatch,
        }
      }),

      clearCanvasPresetOverride: () => set((state) => ({
        canvasPresetOverride: state.canvasPresetOverride?.source === 'manual' ? null : state.canvasPresetOverride,
      })),

      clearCanvasMediaOverride: () => set((state) => ({
        canvasEngineSettings: normalizeCanvasEngineSettings({
          ...state.canvasEngineSettings,
          manualMediaOverrideId: null,
        }),
      })),

      selectCanvasPreset: (id) => set(() => {
        if (isCanvasLegacyEffectPresetId(id)) return {}
        if (!presetUsableOrReport('canvas', id, CANVAS_PRESET_BY_ID[id]?.name)) return {}
        const preset = CANVAS_PRESET_BY_ID[id] ?? CANVAS_PRESET_BY_ID[DEFAULT_CANVAS_PRESET_ID]
        return {
          selectedCanvasPresetId: preset.id,
          canvasPresetSettings: sceneStartSettings(preset.settings),
          canvasPresetOverride: {
            source: 'manual' as const,
            presetId: preset.id,
            label: 'User-selected scene',
          },
        }
      }),

      setCanvasPresetSettings: (patch) => set((state) => {
        const compatibilityPatch = 'drySourceMix' in patch
          ? { ...patch, sourceVisibility: patch.drySourceMix }
          : 'sourceVisibility' in patch
            ? { ...patch, drySourceMix: patch.sourceVisibility }
            : patch
        return {
          canvasPresetSettings: normalizeCanvasPresetSettings({
            ...state.canvasPresetSettings,
            ...compatibilityPatch,
          }),
          canvasPresetOverride: {
            source: 'manual' as const,
            presetId: state.selectedCanvasPresetId,
            label: 'User-adjusted scene',
          },
        }
      }),

      resetCanvasPresetSettings: () => set((state) => {
        const preset = CANVAS_PRESET_BY_ID[state.selectedCanvasPresetId] ?? CANVAS_PRESET_BY_ID[DEFAULT_CANVAS_PRESET_ID]
        return {
          canvasPresetSettings: sceneStartSettings(preset.settings),
          canvasPresetOverride: {
            source: 'manual' as const,
            presetId: preset.id,
            label: 'User-selected scene',
          },
        }
      }),

      addCanvasMediaItems: (items) => set((state) => {
        if (items.length === 0) return {}

        const existingIds = new Set(state.canvasMediaItems.map(item => item.id))
        const nextIds = new Set(existingIds)
        const freshItems: CanvasMediaItem[] = []
        const discardedItems: CanvasMediaItem[] = []
        items.forEach(item => {
          if (!isCanvasMediaItemRuntimeUsable(item) || nextIds.has(item.id)) {
            discardedItems.push(item)
            return
          }
          nextIds.add(item.id)
          freshItems.push(item)
        })
        revokeCanvasMediaObjectUrls(discardedItems)
        if (freshItems.length === 0) return repairCanvasRuntimeState(state)

        const nextItems = [...state.canvasMediaItems, ...freshItems]
        const nextActiveId = state.activeCanvasMediaId ?? freshItems[0].id
        const nextSelectedId = state.selectedCanvasMediaId ?? nextActiveId
        const activatedFreshItem = state.activeCanvasMediaId === null && nextActiveId !== null

        const canvasOrchestrationSettings = state.canvasOrchestrationSettings.renderMode === 'single' && nextActiveId
          ? normalizeCanvasOrchestrationSettings({
              ...state.canvasOrchestrationSettings,
              primaryLayer: retargetCanvasPrimaryLayerForMedia(state.canvasOrchestrationSettings, nextActiveId),
            })
          : state.canvasOrchestrationSettings

        const repaired = repairCanvasRuntimeState({
          ...state,
          canvasMediaItems: nextItems,
          selectedCanvasMediaId: nextSelectedId,
          activeCanvasMediaId: nextActiveId,
          canvasEngineSettings: activatedFreshItem
            ? normalizeCanvasEngineSettings({ ...state.canvasEngineSettings, rotation: 0 })
            : state.canvasEngineSettings,
        })
        return {
          ...repaired,
          canvasOrchestrationSettings,
        }
      }),

      focusCanvasMediaItem: (id) => set((state) => {
        const nextId = typeof id === 'string' && id.trim() ? id.trim() : null
        if (state.selectedCanvasMediaId === nextId) return {}
        return { selectedCanvasMediaId: nextId }
      }),

      selectCanvasMediaItem: (id, options) => set((state) => {
        if (typeof id !== 'string' || id.trim().length === 0) return repairCanvasRuntimeState(state)
        const nextId = id.trim()
        const manualMediaOverrideId = state.canvasEngineSettings.manualMediaOverrideId
        const manualMediaOverrideValid = typeof manualMediaOverrideId === 'string' && manualMediaOverrideId.trim().length > 0
        if (options?.manual === false && manualMediaOverrideValid) return repairCanvasRuntimeState(state)

        const manualSelection = options?.manual !== false
        let canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          ...(manualSelection
            ? { renderMode: 'single' as const, authoredLayers: [], primaryLayer: null }
            : {}),
        })
        if (canvasOrchestrationSettings.renderMode === 'single') {
          canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
            ...canvasOrchestrationSettings,
            primaryLayer: retargetCanvasPrimaryLayerForMedia(canvasOrchestrationSettings, nextId),
          })
        }
        const repaired = repairCanvasRuntimeState({
          ...state,
          selectedCanvasMediaId: nextId,
          activeCanvasMediaId: nextId,
          canvasOrchestrationSettings,
          canvasEngineSettings: normalizeCanvasEngineSettings({
            ...state.canvasEngineSettings,
            selectedMediaId: nextId,
            mediaIds: uniqueCanvasMediaIds([...state.canvasEngineSettings.mediaIds, ...state.canvasMediaItems.map(item => item.id), nextId]),
            manualMediaOverrideId: options?.manual === false ? null : nextId,
            rotation: 0,
          }),
        })
        return {
          ...repaired,
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-morph' ? { canvasPresetSettings: { ...state.canvasPresetSettings, morph: { ...state.canvasPresetSettings.morph, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-contour' ? { canvasPresetSettings: { ...state.canvasPresetSettings, contour: { ...state.canvasPresetSettings.contour, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-inlay' ? { canvasPresetSettings: { ...state.canvasPresetSettings, inlay: { ...state.canvasPresetSettings.inlay, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-strata' ? { canvasPresetSettings: { ...state.canvasPresetSettings, strata: { ...state.canvasPresetSettings.strata, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-erode' ? { canvasPresetSettings: { ...state.canvasPresetSettings, erode: { ...state.canvasPresetSettings.erode, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-rift' ? { canvasPresetSettings: { ...state.canvasPresetSettings, rift: { ...state.canvasPresetSettings.rift, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-infiniform' ? { canvasPresetSettings: { ...state.canvasPresetSettings, infiniForm: { ...state.canvasPresetSettings.infiniForm, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-membrane' ? { canvasPresetSettings: { ...state.canvasPresetSettings, membrane: { ...state.canvasPresetSettings.membrane, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-inflate' ? { canvasPresetSettings: { ...state.canvasPresetSettings, inflate: { ...state.canvasPresetSettings.inflate, sourceMode: 'single' as const } } } : {}),
          ...(manualSelection && state.selectedCanvasPresetId === 'canvas-singularity' ? { canvasPresetSettings: { ...state.canvasPresetSettings, singularity: { ...state.canvasPresetSettings.singularity, sourceMode: 'single' as const } } } : {}),
          canvasOrchestrationSettings,
          ...(manualSelection ? { selectedCanvasLayerId: null } : {}),
        }
      }),

      restartCanvasVideo: () => set((state) => ({
        canvasVideoRestartRevision: state.canvasVideoRestartRevision + 1,
      })),

      setCanvasMediaTiming: (mediaId, patch) => set((state) => {
        if (typeof mediaId !== 'string' || mediaId.trim().length === 0) return {}
        const legacyItem = state.canvasMediaItems.find(item => item.id === mediaId) ?? null
        const timing = normalizeCanvasVideoTimingSettings({
          ...DEFAULT_CANVAS_VIDEO_TIMING_SETTINGS,
          ...(state.canvasMediaTimingById[mediaId] ?? legacyItem?.timing ?? {}),
          ...patch,
        })
        return {
          canvasMediaTimingById: {
            ...state.canvasMediaTimingById,
            [mediaId]: timing,
          },
          canvasMediaItems: state.canvasMediaItems.map(item => (
            item.id === mediaId ? { ...item, timing } : item
          )),
        }
      }),

      removeLibraryMediaReferences: (mediaId) => set((state) => {
        const patch: Partial<ReactStoreState> = {}
        const orchestration = state.canvasOrchestrationSettings
        const engine = state.canvasEngineSettings
        const detached = orchestration.primaryLayer?.kind === 'detached' ? orchestration.primaryLayer.layer.mediaId : null
        const inCanvas = detached === mediaId
          || orchestration.authoredLayers.some(layer => layer.mediaId === mediaId)
          || orchestration.mediaPools.some(pool => pool.mediaIds.includes(mediaId))
          || mediaId in orchestration.mediaRolesById
          || Object.values(orchestration.mediaLocksByLayer).includes(mediaId)
          || mediaId in state.canvasMediaTimingById
          || engine.mediaIds.includes(mediaId)
          || [engine.selectedMediaId, engine.manualMediaOverrideId, state.selectedCanvasMediaId, state.activeCanvasMediaId].includes(mediaId)

        if (inCanvas) {
          const without = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([id]) => id !== mediaId))
          const keep = (id: string | null) => (id === mediaId ? null : id)
          const authoredLayers = normalizeCanvasAuthoredLayers(orchestration.authoredLayers.filter(layer => layer.mediaId !== mediaId))
          const activeCanvasMediaId = keep(state.activeCanvasMediaId)
          let next = normalizeCanvasOrchestrationSettings({
            ...orchestration,
            renderMode: authoredLayers.length > 0 ? orchestration.renderMode : 'single',
            authoredLayers,
            primaryLayer: detached === mediaId ? null : orchestration.primaryLayer,
            mediaPools: orchestration.mediaPools.map(pool => ({ ...pool, mediaIds: pool.mediaIds.filter(id => id !== mediaId) })),
            mediaRolesById: without(orchestration.mediaRolesById),
            mediaLocksByLayer: Object.fromEntries(Object.entries(orchestration.mediaLocksByLayer).filter(([, id]) => id !== mediaId)),
            poolRevision: orchestration.poolRevision + 1,
          })
          if (next.renderMode === 'single') {
            next = normalizeCanvasOrchestrationSettings({ ...next, primaryLayer: retargetCanvasPrimaryLayerForMedia(next, activeCanvasMediaId) })
          }
          const selectedLayerId = authoredLayers.some(layer => layer.id === state.selectedCanvasLayerId) ? state.selectedCanvasLayerId : null
          Object.assign(patch, {
            canvasOrchestrationSettings: next,
            selectedCanvasLayerId: selectedLayerId,
            canvasControlScope: normalizeCanvasControlScope(state.canvasControlScope, authoredLayers),
            canvasMediaItems: state.canvasMediaItems.filter(item => item.id !== mediaId),
            canvasMediaTimingById: without(state.canvasMediaTimingById),
            selectedCanvasMediaId: keep(state.selectedCanvasMediaId),
            activeCanvasMediaId,
            canvasEngineSettings: normalizeCanvasEngineSettings({
              ...engine,
              mediaIds: engine.mediaIds.filter(id => id !== mediaId),
              selectedMediaId: keep(engine.selectedMediaId),
              manualMediaOverrideId: keep(engine.manualMediaOverrideId),
            }),
          })
        }

        // Undo and redo snapshots are cleaned too, or undoing would bring the deleted media back.
        const cleanSnapshot = (snapshot: CanvasShowManagerHistorySnapshot) => {
          const shows = removeMediaFromCanvasShows(snapshot.canvasShowManagerShows, mediaId)
          return shows === snapshot.canvasShowManagerShows ? snapshot : { ...snapshot, canvasShowManagerShows: shows }
        }
        const shows = removeMediaFromCanvasShows(state.canvasShowManagerShows, mediaId)
        if (shows !== state.canvasShowManagerShows) {
          patch.canvasShowManagerShows = shows
          if (!shows.some(show => show.mediaElements.some(element => element.id === state.canvasShowManagerEditingElementId))) {
            patch.canvasShowManagerEditingElementId = null
          }
        }
        patch.canvasShowManagerUndoStack = state.canvasShowManagerUndoStack.map(cleanSnapshot)
        patch.canvasShowManagerRedoStack = state.canvasShowManagerRedoStack.map(cleanSnapshot)
        if (state.canvasShowManagerHistoryTransaction) {
          patch.canvasShowManagerHistoryTransaction = cleanSnapshot(state.canvasShowManagerHistoryTransaction)
        }

        const pixGridState = removeMediaFromPixGridState(state.pixGridState, mediaId)
        if (pixGridState !== state.pixGridState) patch.pixGridState = pixGridState
        const reactPresets = removeMediaFromPixGridPresets(state.reactPresets, mediaId)
        if (reactPresets !== state.reactPresets) patch.reactPresets = reactPresets

        if (state.xyScopeSettings.svgMediaId === mediaId) patch.xyScopeSettings = { ...state.xyScopeSettings, svgMediaId: null }
        if (state.headlinerSettings.backdropMediaId === mediaId) patch.headlinerSettings = { ...state.headlinerSettings, backdropMediaId: null }
        if (state.canvasPresetSettings.shiftgrid.primaryTargetMediaId === mediaId) {
          patch.canvasPresetSettings = {
            ...state.canvasPresetSettings,
            shiftgrid: { ...state.canvasPresetSettings.shiftgrid, primaryTargetMediaId: null },
          }
        }
        return patch
      }),

      removeCanvasMediaItem: (id) => set((state) => {
        const removeIndex = state.canvasMediaItems.findIndex(item => item.id === id)
        if (removeIndex < 0) return repairCanvasRuntimeState(state)
        revokeCanvasMediaObjectUrl(state.canvasMediaItems[removeIndex])

        const nextItems = state.canvasMediaItems.filter(item => item.id !== id)
        const fallbackItem = nextItems[removeIndex] ?? nextItems[removeIndex - 1] ?? nextItems[0] ?? null
        const nextSelectedId = state.selectedCanvasMediaId === id ? fallbackItem?.id ?? null : state.selectedCanvasMediaId
        const nextActiveId = state.activeCanvasMediaId === id ? fallbackItem?.id ?? null : state.activeCanvasMediaId

        const { [id]: _removedTiming, ...nextTimingById } = state.canvasMediaTimingById
        void _removedTiming
        const authoredLayers = normalizeCanvasAuthoredLayers(
          state.canvasOrchestrationSettings.authoredLayers.filter(layer => layer.mediaId !== id),
        )
        const selectedLayerStillExists = authoredLayers.some(layer => layer.id === state.selectedCanvasLayerId)

        let canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
          ...state.canvasOrchestrationSettings,
          authoredLayers,
          mediaPools: state.canvasOrchestrationSettings.mediaPools.map(pool => ({
            ...pool,
            mediaIds: pool.mediaIds.filter(mediaId => mediaId !== id),
          })),
          mediaRolesById: Object.fromEntries(
            Object.entries(state.canvasOrchestrationSettings.mediaRolesById).filter(([mediaId]) => mediaId !== id),
          ),
          mediaLocksByLayer: Object.fromEntries(
            Object.entries(state.canvasOrchestrationSettings.mediaLocksByLayer).filter(([, mediaId]) => mediaId !== id),
          ),
          poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
        })
        if (canvasOrchestrationSettings.renderMode === 'single') {
          canvasOrchestrationSettings = normalizeCanvasOrchestrationSettings({
            ...canvasOrchestrationSettings,
            primaryLayer: retargetCanvasPrimaryLayerForMedia(canvasOrchestrationSettings, nextActiveId),
          })
        }
        const repaired = repairCanvasRuntimeState({
          ...state,
          canvasMediaItems: nextItems,
          canvasMediaTimingById: nextTimingById,
          selectedCanvasMediaId: nextSelectedId,
          activeCanvasMediaId: nextActiveId,
          canvasOrchestrationSettings,
          canvasEngineSettings: normalizeCanvasEngineSettings({
            ...state.canvasEngineSettings,
            selectedMediaId: nextActiveId,
            mediaIds: nextItems.map(item => item.id),
            manualMediaOverrideId: state.canvasEngineSettings.manualMediaOverrideId === id
              ? null
              : state.canvasEngineSettings.manualMediaOverrideId,
          }),
        })
        return {
          ...repaired,
          canvasVideoRestartRevision: state.canvasVideoRestartRevision + 1,
          selectedCanvasLayerId: selectedLayerStillExists ? state.selectedCanvasLayerId : null,
          canvasOrchestrationSettings,
        }
      }),

      clearCanvasMediaItems: () => set((state) => {
        const removedIds = new Set(state.canvasMediaItems.map(item => item.id))
        revokeCanvasMediaObjectUrls(state.canvasMediaItems)
        const authoredLayers = state.canvasOrchestrationSettings.authoredLayers.filter(layer => !removedIds.has(layer.mediaId))
        const mediaPools = state.canvasOrchestrationSettings.mediaPools.map(pool => ({
          ...pool,
          mediaIds: pool.mediaIds.filter(id => !removedIds.has(id)),
        }))
        const mediaRolesById = Object.fromEntries(
          Object.entries(state.canvasOrchestrationSettings.mediaRolesById).filter(([id]) => !removedIds.has(id)),
        )
        const mediaLocksByLayer = Object.fromEntries(
          Object.entries(state.canvasOrchestrationSettings.mediaLocksByLayer).filter(([, id]) => !removedIds.has(id)),
        )
        const orchestrationChanged = authoredLayers.length !== state.canvasOrchestrationSettings.authoredLayers.length
          || mediaPools.some((pool, index) => pool.mediaIds.length !== state.canvasOrchestrationSettings.mediaPools[index]?.mediaIds.length)
          || Object.keys(mediaRolesById).length !== Object.keys(state.canvasOrchestrationSettings.mediaRolesById).length
          || Object.keys(mediaLocksByLayer).length !== Object.keys(state.canvasOrchestrationSettings.mediaLocksByLayer).length
          || state.canvasOrchestrationSettings.primaryLayer !== null
        return {
          canvasMediaItems: [],
          canvasMediaTimingById: {},
          selectedCanvasMediaId: null,
          activeCanvasMediaId: null,
          selectedCanvasLayerId: authoredLayers.some(layer => layer.id === state.selectedCanvasLayerId)
            ? state.selectedCanvasLayerId
            : null,
          canvasVideoRestartRevision: state.canvasVideoRestartRevision + 1,
          canvasEngineSettings: normalizeCanvasEngineSettings({
            ...state.canvasEngineSettings,
            selectedMediaId: null,
            mediaIds: [],
            manualMediaOverrideId: null,
          }),
          canvasOrchestrationSettings: orchestrationChanged
            ? normalizeCanvasOrchestrationSettings({
                ...state.canvasOrchestrationSettings,
                authoredLayers,
                primaryLayer: null,
                mediaPools,
                mediaRolesById,
                mediaLocksByLayer,
                poolRevision: state.canvasOrchestrationSettings.poolRevision + 1,
              })
            : state.canvasOrchestrationSettings,
        }
      }),

      loadShowManagerShowsFromCloud: async () => {
        // IndexedDB rehydration is asynchronous. Wait for it before deciding
        // whether an empty cloud library needs the one-time local Show upgrade.
        await waitForReactStoreHydration()
        const state = get()
        const initialLibraryFingerprint = JSON.stringify({
          shows: state.showManagerShows,
          canvas: state.canvasShowManagerShows,
        })
        const listed = await listShowManagerCloudBundles()
        if (!listed.ok) {
          reportShowManagerCloudFailure(listed.message)
          return false
        }
        if (listed.mode === 'local-fallback') return true
        // The loaded local library must be this account's own (it is filed per account). If the account changed while the
        // library was listed, nothing here belongs to it: never upload one account's Shows into another account.
        if (!isPersistenceAccount(listed.userId)) return false

        let bundles = listed.bundles.map(normalizeShowManagerCloudBundleForStore)

        // One-time upgrade path for Shows authored before Supabase persistence.
        // A 'started' marker makes the migration resumable if the network drops
        // after only some Shows reach Supabase, without later resurrecting Shows
        // that the user intentionally deleted after migration completed.
        const migrationState = getShowManagerCloudMigrationState(listed.userId)
        if (migrationState !== 'complete') {
          const localBundles = state.showManagerShows
            .map(show => buildShowManagerCloudBundleFromState(state, show.id))
            .filter((bundle): bundle is Omit<ShowManagerCloudBundle, 'revision'> => bundle !== null)

          if (migrationState === 'none' && bundles.length > 0) {
            // This account already has a cloud Show library. Treat it as canonical
            // rather than uploading potentially stale IndexedDB rows from this device.
            setShowManagerCloudMigrationState(listed.userId, 'complete')
          } else {
            if (migrationState === 'none') setShowManagerCloudMigrationState(listed.userId, 'started')
            const cloudIds = new Set(bundles.map(bundle => bundle.show.id))
            for (const bundle of localBundles) {
              if (cloudIds.has(bundle.show.id)) continue
              // Re-checked before every upload: an account switch mid-migration stops it (it resumes on that account's next load).
              if (!isPersistenceAccount(listed.userId)) return false
              const saved = await saveShowManagerCloudBundle(bundle, null, 'create')
              if (!saved.ok) {
                reportShowManagerCloudFailure(`Local Show migration failed: ${saved.message}`)
                return false
              }
              if (saved.mode === 'cloud' && saved.bundle) {
                const migrated = normalizeShowManagerCloudBundleForStore(saved.bundle)
                bundles.push(migrated)
                cloudIds.add(migrated.show.id)
              }
            }
            setShowManagerCloudMigrationState(listed.userId, 'complete')
          }
        }

        const currentBeforeApply = get()
        const currentLibraryFingerprint = JSON.stringify({
          shows: currentBeforeApply.showManagerShows,
          canvas: currentBeforeApply.canvasShowManagerShows,
        })
        if (currentLibraryFingerprint !== initialLibraryFingerprint) return false

        showManagerCloudRevisions.clear()
        bundles.forEach(bundle => showManagerCloudRevisions.set(bundle.show.id, bundle.revision))

        const cloudShowIds = new Set(bundles.map(bundle => bundle.show.id))
        const patch: Partial<ReactStoreState> = {
          showManagerShows: bundles.map(bundle => bundle.show),
          canvasShowManagerShows: bundles.flatMap(bundle => bundle.canvas ? [bundle.canvas] : []),
          canvasShowManagerActiveShowId: currentBeforeApply.canvasShowManagerActiveShowId && cloudShowIds.has(currentBeforeApply.canvasShowManagerActiveShowId)
            ? currentBeforeApply.canvasShowManagerActiveShowId
            : null,
          showManagerEditingShowId: null,
          canvasShowManagerEditingShowId: null,
          canvasShowManagerEditingSectionId: null,
          canvasShowManagerEditingElementId: null,
          canvasShowManagerUndoStack: [],
          canvasShowManagerRedoStack: [],
          canvasShowManagerHistoryTransaction: null,
        }
        set(patch)
        await persistShowManagerLocalCache(
          get(),
          'The cloud Show library loaded, but its local recovery cache could not be updated.',
        )
        return true
      },

      createShowManagerShow: async (input) => {
        if (showManagerLibraryMutationInFlight) return null
        showManagerLibraryMutationInFlight = true
        try {
          const state = get()
          if (!isShowManagerShowNameAvailable(state.showManagerShows, input.name)) return null
          const show = createSharedShowManagerShow(input)
          if (!show) return null

          // Engine mirrors are supporting authoring containers, not Show/section ownership.
          // Seed both silently so browsing an engine never has to create a second "Show".
          const canvasShow: CanvasShowManagerShow = { ...createCanvasShowManagerShow(show.name, show.id), sections: [] }
          const patch: Partial<ReactStoreState> = {
            showManagerShows: [...state.showManagerShows, show],
            showManagerEditingShowId: show.id,
            canvasShowManagerShows: [...state.canvasShowManagerShows, canvasShow],
            canvasShowManagerEditingShowId: show.id,
            canvasShowManagerEditingSectionId: canvasShow.sections[0]?.id ?? null,
            canvasShowManagerEditingElementId: null,
            canvasShowManagerUndoStack: [],
            canvasShowManagerRedoStack: [],
            canvasShowManagerHistoryTransaction: null,
          }
          const candidate = { ...state, ...patch } as ReactStoreState
          const bundle = buildShowManagerCloudBundleFromState(candidate, show.id)
          if (!bundle) return null
          const cloudSaved = await saveShowManagerCloudBundle(bundle, null, 'create')
          if (!cloudSaved.ok) {
            reportShowManagerCloudFailure(cloudSaved.message)
            return null
          }
          if (cloudSaved.mode === 'cloud' && cloudSaved.bundle) {
            showManagerCloudRevisions.set(show.id, cloudSaved.bundle.revision)
          }
          const cached = await persistShowManagerLocalCache(
            candidate,
            'The Show was saved to Supabase, but its local recovery cache could not be updated.',
          )
          if (cloudSaved.mode === 'local-fallback' && !cached) return null
          // Supabase is canonical once a cloud create succeeds; a cache failure
          // must not make the newly-created remote Show disappear from live state.
          set(patch)
          return show.id
        } finally {
          showManagerLibraryMutationInFlight = false
        }
      },

      duplicateShowManagerShow: async (sourceShowId, input) => {
        if (showManagerLibraryMutationInFlight) return null
        showManagerLibraryMutationInFlight = true
        try {
          const state = get()
          const source = state.showManagerShows.find(show => show.id === sourceShowId)
          if (!source || !source.linkedAudioTrackId) return null
          if (!isShowManagerShowNameAvailable(state.showManagerShows, input.name)) return null

          const duplicate = duplicateShowManagerShowRecord(source, input)
          if (!duplicate) return null
          const sourceCanvas = state.canvasShowManagerShows.find(show => show.id === sourceShowId) ?? null
          if (source.engineIds.includes('canvas') && !sourceCanvas) return null

          const rawCanvasCopy = sourceCanvas
            ? duplicateCanvasShowManagerShow(sourceCanvas, duplicate.id, duplicate.name)
            : null
          const canvasCopy = rawCanvasCopy && duplicate.trackMap
            ? syncCanvasShowManagerSectionsToTrackMap(rawCanvasCopy, duplicate.trackMap.sections)
            : rawCanvasCopy
          const primaryEngineId = duplicate.engineIds[0] ?? null
          const patch: Partial<ReactStoreState> = {
            showManagerShows: [...state.showManagerShows, duplicate],
            showManagerEditingShowId: duplicate.id,
            canvasShowManagerEditingShowId: primaryEngineId === 'canvas' && canvasCopy ? duplicate.id : null,
            canvasShowManagerEditingSectionId: primaryEngineId === 'canvas' ? canvasCopy?.sections[0]?.id ?? null : null,
            canvasShowManagerEditingElementId: null,
            canvasShowManagerUndoStack: [],
            canvasShowManagerRedoStack: [],
            canvasShowManagerHistoryTransaction: null,
            ...(canvasCopy ? { canvasShowManagerShows: [...state.canvasShowManagerShows, canvasCopy] } : {}),
          }
          const candidate = { ...state, ...patch } as ReactStoreState
          const bundle = buildShowManagerCloudBundleFromState(candidate, duplicate.id)
          if (!bundle) return null
          const cloudSaved = await saveShowManagerCloudBundle(bundle, null, 'create')
          if (!cloudSaved.ok) {
            reportShowManagerCloudFailure(cloudSaved.message)
            return null
          }
          if (cloudSaved.mode === 'cloud' && cloudSaved.bundle) {
            showManagerCloudRevisions.set(duplicate.id, cloudSaved.bundle.revision)
          }
          const cached = await persistShowManagerLocalCache(
            candidate,
            'The Show copy was saved to Supabase, but its local recovery cache could not be updated.',
          )
          if (cloudSaved.mode === 'local-fallback' && !cached) return null
          set(patch)
          return duplicate.id
        } finally {
          showManagerLibraryMutationInFlight = false
        }
      },

      deleteShowManagerShow: async (showId) => {
        if (showManagerLibraryMutationInFlight) return false
        showManagerLibraryMutationInFlight = true
        try {
          const state = get()
          if (!state.showManagerShows.some(show => show.id === showId)) return false

          const cloudDeleted = await deleteShowManagerCloudShow(showId, showManagerCloudRevisions.get(showId) ?? null)
          if (!cloudDeleted.ok) {
            reportShowManagerCloudFailure(cloudDeleted.message)
            return false
          }

          const deletingOpenShow = state.showManagerEditingShowId === showId
          const deletingCanvasEditingShow = state.canvasShowManagerEditingShowId === showId
          const patch: Partial<ReactStoreState> = {
            showManagerShows: state.showManagerShows.filter(show => show.id !== showId),
            canvasShowManagerShows: state.canvasShowManagerShows.filter(show => show.id !== showId),
            canvasShowManagerActiveShowId: state.canvasShowManagerActiveShowId === showId ? null : state.canvasShowManagerActiveShowId,
            ...(deletingOpenShow ? { showManagerEditingShowId: null } : {}),
            ...(deletingOpenShow || deletingCanvasEditingShow ? {
              canvasShowManagerEditingShowId: null,
              canvasShowManagerEditingSectionId: null,
              canvasShowManagerEditingElementId: null,
              canvasShowManagerUndoStack: [],
              canvasShowManagerRedoStack: [],
              canvasShowManagerHistoryTransaction: null,
            } : {}),
          }
          const candidate = { ...state, ...patch } as ReactStoreState
          const cached = await persistShowManagerLocalCache(
            candidate,
            'The Show was deleted from Supabase, but the local recovery cache could not be updated.',
          )
          if (cloudDeleted.mode === 'local-fallback' && !cached) return false
          showManagerCloudRevisions.delete(showId)
          set(patch)
          return true
        } finally {
          showManagerLibraryMutationInFlight = false
        }
      },

      selectShowManagerShow: (showId) => set(state => {
        if (!showId || !state.showManagerShows.some(show => show.id === showId)) {
          return { showManagerEditingShowId: null }
        }
        return {
          showManagerEditingShowId: showId,
          ...ensureShowManagerAuthoringMirrorsPatch(state, showId),
        }
      }),

      ensureShowManagerAuthoringMirrors: (showId) =>
        set(state => ensureShowManagerAuthoringMirrorsPatch(state, showId)),

      replaceShowManagerSectionEngine: (showId, sectionId, engineId) => {
        get().ensureShowManagerAuthoringMirrors(showId)
        let replaced = false
        set(s => {
          const sharedShow = s.showManagerShows.find(show => show.id === showId) ?? null
          const currentSection = sharedShow?.trackMap?.sections.find(section => section.id === sectionId) ?? null
          if (!sharedShow?.trackMap || !currentSection) return {}
          if (currentSection.engineId === engineId) {
            replaced = true
            return {}
          }

          let canvasShows = s.canvasShowManagerShows
          if (currentSection.engineId === 'canvas') {
            canvasShows = canvasShows.map(show => {
              if (show.id !== showId) return show
              const range = getCanvasShowManagerSectionRanges(show).find(candidate => candidate.sectionId === sectionId)
              if (!range) return show
              return {
                ...show,
                mediaElements: show.mediaElements.filter(element => !(
                  element.showStartSec < range.endSec && element.showEndSec > range.startSec
                )),
              }
            })
          }

          const nextTrackMap = setShowManagerTrackMapSectionEngine(sharedShow.trackMap, sectionId, engineId)
          canvasShows = canvasShows.map(show => show.id === showId
            ? syncCanvasShowManagerSectionsToTrackMap(show, nextTrackMap.sections)
            : show)
          const nextSharedShow: ShowManagerShowRecord = {
            ...sharedShow,
            engineIds: engineIdsForShowManagerTrackMap(nextTrackMap),
            trackMap: nextTrackMap,
          }
          replaced = true
          return buildSharedShowManagerTrackMapHistoryPatch(s, {
            showManagerShows: s.showManagerShows.map(show => show.id === showId ? nextSharedShow : show),
            canvasShowManagerShows: canvasShows,
            canvasShowManagerEditingElementId: currentSection.engineId === 'canvas' ? null : s.canvasShowManagerEditingElementId,
          })
        })
        return replaced
      },

      resetShowManagerSession: () => set({
        showManagerEditingShowId: null,
        canvasShowManagerEditingShowId: null,
        canvasShowManagerEditingSectionId: null,
        canvasShowManagerEditingElementId: null,
        canvasShowManagerUndoStack: [],
        canvasShowManagerRedoStack: [],
        canvasShowManagerHistoryTransaction: null,
      }),

      reconcileShowManagerTrackMapFromAnalysis: (input) =>
        set(s => {
          const show = s.showManagerShows.find(candidate => candidate.id === input.showId)
          if (!show || show.linkedAudioTrackId !== input.linkedAudioTrackId) return {}
          const canonical = buildShowManagerCanonicalTrackMap({
            linkedAudioTrackId: input.linkedAudioTrackId,
            analysisVersion: input.analysisVersion,
            durationSec: input.durationSec,
            canonicalSections: input.canonicalSections,
          })
          if (!canonical) return {}
          const legacyAuthored = show.trackMap ? null : resolveLegacyShowManagerTrackMap(s, show, canonical)
          const nextTrackMap = legacyAuthored ?? reconcileShowManagerTrackMap(show.trackMap, canonical)
          const currentSerialized = JSON.stringify(show.trackMap)
          const nextSerialized = JSON.stringify(nextTrackMap)
          const mirrorPatch = buildShowManagerTrackMapMirrorPatch(s, show.id, nextTrackMap)
          const mirrorsChanged = JSON.stringify(mirrorPatch.canvasShowManagerShows) !== JSON.stringify(s.canvasShowManagerShows)
          if (currentSerialized === nextSerialized && !mirrorsChanged) return {}
          return {
            showManagerShows: s.showManagerShows.map(candidate => candidate.id === show.id
              ? { ...candidate, trackMap: nextTrackMap }
              : candidate),
            ...mirrorPatch,
          }
        }),

      updateShowManagerTrackMapSection: (showId, sectionId, patch) =>
        set(s => {
          const show = s.showManagerShows.find(candidate => candidate.id === showId)
          if (!show?.trackMap) return {}
          const { startSec, endSec, ...metadataPatch } = patch
          let nextTrackMap = Object.keys(metadataPatch).length > 0
            ? updateSharedShowManagerTrackMapSection(show.trackMap, sectionId, metadataPatch)
            : show.trackMap
          if (typeof startSec === 'number' && Number.isFinite(startSec)) {
            nextTrackMap = updateSharedShowManagerTrackMapBoundary(nextTrackMap, sectionId, 'start', startSec, null, null)
          }
          if (typeof endSec === 'number' && Number.isFinite(endSec)) {
            nextTrackMap = updateSharedShowManagerTrackMapBoundary(nextTrackMap, sectionId, 'end', endSec, null, null)
          }
          if (nextTrackMap === show.trackMap || JSON.stringify(nextTrackMap) === JSON.stringify(show.trackMap)) return {}
          const nextShows = s.showManagerShows.map(candidate => candidate.id === showId
            ? { ...candidate, trackMap: nextTrackMap }
            : candidate)
          const mirrorPatch = buildShowManagerTrackMapMirrorPatch(s, showId, nextTrackMap)
          return buildSharedShowManagerTrackMapHistoryPatch(s, {
            showManagerShows: nextShows,
            ...mirrorPatch,
          })
        }),

      updateShowManagerTrackMapBoundary: (showId, sectionId, edge, newTime, neighborId, neighborTime) =>
        set(s => {
          const show = s.showManagerShows.find(candidate => candidate.id === showId)
          if (!show?.trackMap) return {}
          const nextTrackMap = updateSharedShowManagerTrackMapBoundary(
            show.trackMap,
            sectionId,
            edge,
            newTime,
            neighborId,
            neighborTime,
          )
          if (nextTrackMap === show.trackMap || JSON.stringify(nextTrackMap) === JSON.stringify(show.trackMap)) return {}
          const nextShows = s.showManagerShows.map(candidate => candidate.id === showId
            ? { ...candidate, trackMap: nextTrackMap }
            : candidate)
          const mirrorPatch = buildShowManagerTrackMapMirrorPatch(s, showId, nextTrackMap)
          return buildSharedShowManagerTrackMapHistoryPatch(s, {
            showManagerShows: nextShows,
            ...mirrorPatch,
          })
        }),

      createCanvasShowManagerShow: (name) => {
        const state = get()
        const normalizedName = normalizeCanvasShowManagerName(name)
        if (!isCanvasShowManagerNameAvailable(state.canvasShowManagerShows, normalizedName)) return null
        const show = createCanvasShowManagerShow(normalizedName)
        set(s => buildCanvasShowManagerHistoryMutationPatch(s, {
          canvasShowManagerShows: [...s.canvasShowManagerShows, show],
          canvasShowManagerEditingShowId: show.id,
          canvasShowManagerEditingSectionId: show.sections[0]?.id ?? null,
          canvasShowManagerEditingElementId: null,
        }))
        return show.id
      },

      selectCanvasShowManagerShow: (showId) =>
        set(s => {
          if (showId == null) {
            return {
              canvasShowManagerEditingShowId: null,
              canvasShowManagerEditingSectionId: null,
              canvasShowManagerEditingElementId: null,
            }
          }
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === showId)
          if (!show) return {}
          const currentSectionIsValid = show.sections.some(section => section.id === s.canvasShowManagerEditingSectionId)
          return {
            canvasShowManagerEditingShowId: show.id,
            canvasShowManagerEditingSectionId: currentSectionIsValid
              ? s.canvasShowManagerEditingSectionId
              : show.sections[0]?.id ?? null,
            canvasShowManagerEditingElementId: s.canvasShowManagerEditingShowId === show.id
              && show.mediaElements.some(element => element.id === s.canvasShowManagerEditingElementId)
              ? s.canvasShowManagerEditingElementId
              : null,
          }
        }),

      selectCanvasShowManagerSection: (sectionId) =>
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === s.canvasShowManagerEditingShowId)
          if (!show) return { canvasShowManagerEditingSectionId: null }
          if (sectionId == null) return { canvasShowManagerEditingSectionId: null }
          return show.sections.some(section => section.id === sectionId)
            ? { canvasShowManagerEditingSectionId: sectionId }
            : { canvasShowManagerEditingSectionId: show.sections[0]?.id ?? null }
        }),

      selectCanvasShowManagerMediaElement: (elementId) =>
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === s.canvasShowManagerEditingShowId)
          if (!show || elementId == null) return { canvasShowManagerEditingElementId: null }
          return show.mediaElements.some(element => element.id === elementId)
            ? { canvasShowManagerEditingElementId: elementId }
            : { canvasShowManagerEditingElementId: null }
        }),

      renameCanvasShowManagerShow: (showId, name) => {
        let renamed = false
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === showId)
          const normalizedName = normalizeCanvasShowManagerName(name)
          if (!show
            || !isCanvasShowManagerNameAvailable(s.canvasShowManagerShows, normalizedName, showId)
            || !isShowManagerShowNameAvailable(s.showManagerShows, normalizedName, showId)) return {}
          const nextShow = renameCanvasShowManagerShow(show, normalizedName)
          renamed = true
          const sharedChanged = s.showManagerShows.some(candidate => candidate.id === showId && candidate.name !== normalizedName)
          if (nextShow === show && !sharedChanged) return {}
          return {
            ...buildCanvasShowManagerHistoryMutationPatch(s, {
              canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === showId ? nextShow : candidate),
            }),
            showManagerShows: s.showManagerShows.map(candidate => candidate.id === showId
              ? { ...candidate, name: normalizedName }
              : candidate),
          }
        })
        return renamed
      },

      updateCanvasShowManagerSectionDuration: (showId, sectionId, durationSec) => {
        // Audio-bound Shows use the shared Track Map boundary editor. Keeping this
        // legacy Canvas duration API read-only for them prevents a second timing truth.
        if (get().showManagerShows.some(show => show.id === showId && show.linkedAudioTrackId)) return null
        let edit: CanvasShowManagerSectionDurationEdit | null = null
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === showId)
          if (!show) return {}
          edit = updateCanvasShowManagerSectionDuration(show, sectionId, durationSec)
          if (!edit || edit.show === show) return {}
          return buildCanvasShowManagerHistoryMutationPatch(s, {
            canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === showId ? edit!.show : candidate),
          })
        })
        return edit
      },

      addCanvasShowManagerMediaElement: (input) => {
        get().ensureShowManagerAuthoringMirrors(input.showId)
        let result: CanvasShowManagerMediaElementMutationResult = {
          ok: false,
          code: 'show-not-found',
          message: 'Open a Canvas Show before adding media.',
        }
        set(s => {
          const sharedShow = s.showManagerShows.find(candidate => candidate.id === input.showId) ?? null
          const sharedSection = sharedShow?.trackMap?.sections.find(candidate => candidate.id === input.sectionId) ?? null
          if (sharedSection?.engineId && sharedSection.engineId !== 'canvas') {
            result = {
              ok: false,
              code: 'invalid-range',
              message: `This section is already authored by ${sharedSection.engineId}. Clear the section before using Canvas.`,
            }
            return {}
          }
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === input.showId)
          if (!show) return {}
          const range = getCanvasShowManagerSectionRanges(show).find(candidate => candidate.sectionId === input.sectionId)
          if (!range) {
            result = { ok: false, code: 'section-not-found', message: 'Select a Show section before adding media.' }
            return {}
          }
          const next = createCanvasShowManagerMediaElement(show, {
            mediaId: input.mediaId,
            layer: input.layer,
            showStartSec: range.startSec,
            showEndSec: range.endSec,
            timedVideo: input.timedVideo,
            sourceDurationSec: input.sourceDurationSec,
          })
          result = next
          if (!next.ok) return {}
          const nextSharedShow = sharedShow
            ? assignShowManagerSectionEngine(sharedShow, input.sectionId, 'canvas')
            : null
          if (sharedShow && !nextSharedShow) return {}
          if (nextSharedShow && nextSharedShow !== sharedShow) {
            return buildSharedShowManagerTrackMapHistoryPatch(s, {
              showManagerShows: s.showManagerShows.map(candidate => candidate.id === input.showId ? nextSharedShow : candidate),
              canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === input.showId ? next.show : candidate),
              canvasShowManagerEditingElementId: next.element.id,
            })
          }
          return buildCanvasShowManagerHistoryMutationPatch(s, {
            canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === input.showId ? next.show : candidate),
            canvasShowManagerEditingElementId: next.element.id,
          })
        })
        return result
      },

      updateCanvasShowManagerMediaElement: (showId, elementId, patch, sourceDurationSec) => {
        let result: CanvasShowManagerMediaElementMutationResult = {
          ok: false,
          code: 'show-not-found',
          message: 'That Canvas Show is no longer available.',
        }
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === showId)
          if (!show) return {}
          const next = updateCanvasShowManagerMediaElement(show, elementId, patch, sourceDurationSec)
          result = next
          if (!next.ok) return {}
          return buildCanvasShowManagerHistoryMutationPatch(s, {
            canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === showId ? next.show : candidate),
            canvasShowManagerEditingElementId: next.element.id,
          })
        })
        return result
      },

      removeCanvasShowManagerMediaElement: (showId, elementId) => {
        let removed = false
        set(s => {
          const show = s.canvasShowManagerShows.find(candidate => candidate.id === showId)
          if (!show) return {}
          const nextShow = removeCanvasShowManagerMediaElement(show, elementId)
          if (nextShow === show) return {}
          removed = true
          return buildCanvasShowManagerHistoryMutationPatch(s, {
            canvasShowManagerShows: s.canvasShowManagerShows.map(candidate => candidate.id === showId ? nextShow : candidate),
            canvasShowManagerEditingElementId: s.canvasShowManagerEditingElementId === elementId
              ? null
              : s.canvasShowManagerEditingElementId,
          })
        })
        return removed
      },

      deleteCanvasShowManagerShow: (showId) => {
        let deleted = false
        set(s => {
          const index = s.canvasShowManagerShows.findIndex(show => show.id === showId)
          if (index < 0) return {}
          deleted = true
          const shows = s.canvasShowManagerShows.filter(show => show.id !== showId)
          const editingDeleted = s.canvasShowManagerEditingShowId === showId
          const fallback = editingDeleted ? (shows[index] ?? shows[index - 1] ?? null) : null
          const showManagerShows = s.showManagerShows.flatMap(show => {
            if (show.id !== showId) return [show]
            const engineIds = show.engineIds.filter(engineId => engineId !== 'canvas')
            return engineIds.length > 0 ? [{ ...show, engineIds }] : []
          })
          return {
            ...buildCanvasShowManagerHistoryMutationPatch(s, {
            canvasShowManagerShows: shows,
            canvasShowManagerActiveShowId: s.canvasShowManagerActiveShowId === showId
              ? null
              : s.canvasShowManagerActiveShowId,
            canvasShowManagerEditingShowId: editingDeleted
              ? fallback?.id ?? null
              : s.canvasShowManagerEditingShowId,
            canvasShowManagerEditingSectionId: editingDeleted
              ? fallback?.sections[0]?.id ?? null
              : s.canvasShowManagerEditingSectionId,
            canvasShowManagerEditingElementId: editingDeleted ? null : s.canvasShowManagerEditingElementId,
            }),
            showManagerShows,
            showManagerEditingShowId: s.showManagerEditingShowId === showId ? null : s.showManagerEditingShowId,
          }
        })
        return deleted
      },

      undoCanvasShowManagerEdit: () =>
        set(s => {
          const previous = s.canvasShowManagerUndoStack[s.canvasShowManagerUndoStack.length - 1]
          if (!previous) return {}
          const current = captureCanvasShowManagerHistorySnapshot(s)
          return {
            ...restoreCanvasShowManagerHistorySnapshot(previous),
            canvasShowManagerUndoStack: s.canvasShowManagerUndoStack.slice(0, -1),
            canvasShowManagerRedoStack: trimCanvasShowManagerHistory([
              ...s.canvasShowManagerRedoStack,
              current,
            ]),
            canvasShowManagerHistoryTransaction: null,
          }
        }),

      redoCanvasShowManagerEdit: () =>
        set(s => {
          const next = s.canvasShowManagerRedoStack[s.canvasShowManagerRedoStack.length - 1]
          if (!next) return {}
          const current = captureCanvasShowManagerHistorySnapshot(s)
          return {
            ...restoreCanvasShowManagerHistorySnapshot(next),
            canvasShowManagerUndoStack: trimCanvasShowManagerHistory([
              ...s.canvasShowManagerUndoStack,
              current,
            ]),
            canvasShowManagerRedoStack: s.canvasShowManagerRedoStack.slice(0, -1),
            canvasShowManagerHistoryTransaction: null,
          }
        }),

      clearCanvasShowManagerHistory: () => set({
        canvasShowManagerUndoStack: [],
        canvasShowManagerRedoStack: [],
        canvasShowManagerHistoryTransaction: null,
      }),

      beginCanvasShowManagerHistoryTransaction: () => set(s => s.canvasShowManagerHistoryTransaction
        ? {}
        : { canvasShowManagerHistoryTransaction: captureCanvasShowManagerHistorySnapshot(s) }),

      commitCanvasShowManagerHistoryTransaction: () => set(s => {
        const base = s.canvasShowManagerHistoryTransaction
        if (!base) return {}
        if (canvasShowManagerShowsEqual(base.canvasShowManagerShows, s.canvasShowManagerShows)) {
          return { canvasShowManagerHistoryTransaction: null }
        }
        return {
          canvasShowManagerUndoStack: trimCanvasShowManagerHistory([...s.canvasShowManagerUndoStack, base]),
          canvasShowManagerRedoStack: [],
          canvasShowManagerHistoryTransaction: null,
        }
      }),

      cancelCanvasShowManagerHistoryTransaction: () => set(s => s.canvasShowManagerHistoryTransaction
        ? {
            ...restoreCanvasShowManagerHistorySnapshot(s.canvasShowManagerHistoryTransaction),
            canvasShowManagerHistoryTransaction: null,
          }
        : {}),

      saveCanvasShowManagerShow: async (showId, options = {}) => {
        const stateAtSave = get()
        const show = stateAtSave.canvasShowManagerShows.find(candidate => candidate.id === showId)
        if (!show || !validateCanvasShowManagerShow(show).valid) return false

        if (!options.makeActive) {
          return persistShowManagerAuthoredBundle(
            stateAtSave,
            showId,
            'The Canvas Show was saved to Supabase, but its local recovery cache could not be updated.',
          )
        }

        const activationPatch = buildCanvasShowManagerActivationPatch(stateAtSave)
        const persistedCandidate: ReactStoreState = {
          ...stateAtSave,
          ...activationPatch,
          canvasShowManagerActiveShowId: showId,
        }
        if (!(await persistShowManagerAuthoredBundle(
          persistedCandidate,
          showId,
          'The Canvas Show was saved to Supabase, but its local recovery cache could not be updated.',
        ))) return false

        const current = get()
        const currentShow = current.canvasShowManagerShows.find(candidate => candidate.id === showId)
        const stale = !currentShow
          || !validateCanvasShowManagerShow(currentShow).valid
          || !canvasShowManagerShowsEqual(stateAtSave.canvasShowManagerShows, current.canvasShowManagerShows)
        if (stale) {
          // Preserve the pre-cloud Canvas race guarantee: a requested activation
          // must not leave the local recovery cache pointing at the older snapshot
          // when authoring changes while Save is in flight. Supabase intentionally
          // retains the snapshot that the user actually saved; the newer live edits
          // remain local/unsaved until the next explicit Save.
          await persistShowManagerLocalCache(
            current,
            'The latest Canvas edits could not be written to the local recovery cache.',
          )
          return false
        }

        set({ ...activationPatch, canvasShowManagerActiveShowId: showId })
        return true
      },

      setActiveReactPresetId: (id) =>
        requestTextSceneNavigation(() => set((s) => {
          if (id != null) {
            const preset = s.reactPresets.find(p => p.id === id)
            if (preset && isSelectableReactEngineId(preset.engine)) {
              if (!presetUsableOrReport(preset.engine, preset.id, preset.name)) return {}
              return { ...buildPresetPatchForState(preset, s), performancePadTransition: null }
            }
            const legacySelection = resolveLegacyPresetSelectionMigration(s.reactPresets, id)
            if (!legacySelection?.legacySourceId) return {}
            const destination = resolveCinema2LegacyDestination(
              legacySelection.legacyEngineId,
              legacySelection.legacySourceId,
            )
            return destination ? {
              activeReactPresetId: null,
              activeReactEngineId: 'cinema2' as const,
              cinema2Workspace: activateCinema2LegacyDestination(s.cinema2Workspace, destination),
              pendingCinemaLegacySelectionMigration: null,
              performancePadTransition: null,
              ...clearPerformanceActionPatch(),
            } : {}
          }


          if (isStandaloneReactEngineId(s.activeReactEngineId)) {
            return { activeReactPresetId: null, performancePadTransition: null, ...clearPerformanceActionPatch() }
          }

          const fallback = s.reactPresets.find(p => p.engine === s.activeReactEngineId && isSelectableReactEngineId(p.engine))
          return fallback
            ? { ...buildPresetPatchForState(fallback, s), performancePadTransition: null }
            : {
                activeReactPresetId: INITIAL_PRESET_ID,
                activeReactEngineId: INITIAL_ENGINE_ID,
                performancePadTransition: null,
                ...clearPerformanceActionPatch(),
              }
        })),

      setActiveReactEngineId: (id) => get().selectReactEngine(id),

      selectReactEngine: (engineId) => {
        // The retired Sound Drawing engine opens its replacement, Sound Drawing XY.
        if (engineId === 'oscilloscope') return get().selectReactEngine('xyScope')
        return requestTextSceneNavigation(() => set((s) => {
          const pixGridCleanup = engineId === 'pixGrid'
            ? {}
            : {
                pixGridState: normalizePixGridState({
                  ...s.pixGridState,
                  authoringOverlayVisible: false,
                }),
                pixGridHistoryTransaction: null,
              }

          if (!isSelectableReactEngineId(engineId)) {
            const legacySelection = normalizeCinema2LegacySelectionMigration(
              engineId,
              engineId === 'cinematicPortal' ? s.activeReactPresetId : null,
            )
            const destination = legacySelection?.legacySourceId
              ? resolveCinema2LegacyDestination(legacySelection.legacyEngineId, legacySelection.legacySourceId)
              : null
            return {
              activeReactEngineId: INITIAL_ENGINE_ID,
              activeReactPresetId: INITIAL_PRESET_ID,
              ...(destination
                ? { cinema2Workspace: activateCinema2LegacyDestination(s.cinema2Workspace, destination) }
                : {}),
              pendingCinemaLegacySelectionMigration: null,
              performancePadTransition: null,
              ...clearPerformanceActionPatch(),
              ...pixGridCleanup,
            }
          }

          // CANVAS and Cinema are standalone shells with no React presets.
          if (isStandaloneReactEngineId(engineId)) {
            return {
              activeReactEngineId: engineId,
              activeReactPresetId: null,
              performancePadTransition: null,
              // Navigating to CANVAS always starts from Clean Playback — the
              // preset-free base look — so every active media begins unprocessed
              // and the user opts in to Particle Aura / Fractures / Laser Image FX.
              ...(engineId === 'canvas'
                ? {
                    selectedCanvasPresetId: DEFAULT_CANVAS_PRESET_ID,
                    canvasPresetSettings: { ...DEFAULT_CANVAS_PRESET_SETTINGS },
                    canvasPresetOverride: DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
                  }
                : {}),
              ...clearPerformanceActionPatch(),
              ...pixGridCleanup,
            }
          }

          const current = s.activeReactPresetId
            ? s.reactPresets.find(
                preset => preset.id === s.activeReactPresetId && isSelectableReactEngineId(preset.engine),
              )
            : null
          if (current?.engine === engineId) {
            return { activeReactEngineId: engineId, performancePadTransition: null, ...pixGridCleanup }
          }

          const preset = s.reactPresets.find(
            candidate => candidate.engine === engineId && isSelectableReactEngineId(candidate.engine),
          )
          if (preset) return { ...buildPresetPatchForState(preset, s), performancePadTransition: null, ...pixGridCleanup }

          return {
            activeReactEngineId: INITIAL_ENGINE_ID,
            activeReactPresetId: INITIAL_PRESET_ID,
            performancePadTransition: null,
            ...clearPerformanceActionPatch(),
            ...pixGridCleanup,
          }
        }))
      },

      selectReactPreset: (id) =>
        requestTextSceneNavigation(() => set((s) => {
          const safePresetId = replaceRetiredReactPresetId(id) ?? id
          const selected = s.reactPresets.find((p) => p.id === safePresetId)
          if (!selected) return {}
          if (!presetUsableOrReport(selected.engine, selected.id, selected.name)) return {}
          if (!isSelectableReactEngineId(selected.engine)) {
            const legacySelection = resolveLegacyPresetSelectionMigration(s.reactPresets, selected.id)
            if (!legacySelection?.legacySourceId) return {}
            const destination = resolveCinema2LegacyDestination(
              legacySelection.legacyEngineId,
              legacySelection.legacySourceId,
            )
            return destination ? {
              activeReactEngineId: 'cinema2' as const,
              activeReactPresetId: null,
              cinema2Workspace: activateCinema2LegacyDestination(s.cinema2Workspace, destination),
              pendingCinemaLegacySelectionMigration: null,
              performancePadTransition: null,
              ...clearPerformanceActionPatch(),
            } : {}
          }
          const pixGridCleanup = selected.engine === 'pixGrid'
            ? {}
            : {
                pixGridState: normalizePixGridState({
                  ...s.pixGridState,
                  authoringOverlayVisible: false,
                }),
                pixGridHistoryTransaction: null,
              }
          return { ...buildPresetPatchForState(selected, s), performancePadTransition: null, ...pixGridCleanup }
        })),

      updateReactPresetParams: (id, patch) =>
        set((s) => ({
          reactPresets: s.reactPresets.map((p) =>
            p.id === id ? { ...p, params: { ...p.params, ...patch } } : p,
          ),
        })),

      setReactIntensity:       (v) => set({ reactIntensity: v, performancePadTransition: null }),
      setReactMotion:          (v) => set({ reactMotion: v, performancePadTransition: null }),
      setReactGlow:            (v) => set({ reactGlow: v, performancePadTransition: null }),
      setReactBassReactivity:  (v) => set({ reactBassReactivity: v, performancePadTransition: null }),
      setReactTrailDecay:      (v) => set({ reactTrailDecay: v, performancePadTransition: null }),
      setReactFogDensity:      (v) => set({ reactFogDensity: v, performancePadTransition: null }),
      setReactParticleDensity: (v) => set({ reactParticleDensity: v, performancePadTransition: null }),

      setSelectedSectionId: (id) => set({ selectedSectionId: id }),

      setSelectedSectionIdForTrack: (trackId, sectionId) =>
        set((s) => {
          if (trackId == null) return {}
          return { selectedSectionByTrackId: { ...s.selectedSectionByTrackId, [trackId]: sectionId } }
        }),

      suppressAutoSection: (trackId, sectionId) =>
        set((s) => {
          const existing = s.suppressedAutoSectionsByTrackId[trackId] ?? []
          if (existing.includes(sectionId)) return {}
          const isSelectedForTrack = s.selectedSectionByTrackId[trackId] === sectionId
          return {
            suppressedAutoSectionsByTrackId: {
              ...s.suppressedAutoSectionsByTrackId,
              [trackId]: [...existing, sectionId],
            },
            ...(isSelectedForTrack && {
              selectedSectionByTrackId: { ...s.selectedSectionByTrackId, [trackId]: null },
            }),
          }
        }),

      restoreAutoSection: (trackId, sectionId) =>
        set((s) => {
          const existing = s.manualTrackSectionsByTrackId[trackId] ?? []
          const withoutOverride = existing.filter(
            sec => !(sec.id === sectionId && sec.source === 'user-edited-auto'),
          )
          const suppressed = s.suppressedAutoSectionsByTrackId[trackId] ?? []
          const withoutSuppressed = suppressed.filter(id => id !== sectionId)
          return {
            manualTrackSectionsByTrackId: {
              ...s.manualTrackSectionsByTrackId,
              [trackId]: withoutOverride,
            },
            suppressedAutoSectionsByTrackId: {
              ...s.suppressedAutoSectionsByTrackId,
              [trackId]: withoutSuppressed,
            },
          }
        }),

      getManualSectionsForTrack: (trackId) =>
        get().manualTrackSectionsByTrackId[trackId] ?? [],

      addManualSection: (trackId, section) =>
        set((s) => ({
          manualTrackSectionsByTrackId: {
            ...s.manualTrackSectionsByTrackId,
            [trackId]: [...(s.manualTrackSectionsByTrackId[trackId] ?? []), sanitizeLiveTrackSection(section)],
          },
        })),

      updateManualSection: (trackId, id, patch) =>
        set((s) => {
          const existing = s.manualTrackSectionsByTrackId[trackId] ?? []
          return {
            manualTrackSectionsByTrackId: {
              ...s.manualTrackSectionsByTrackId,
              [trackId]: existing.map((sec) => sec.id === id ? sanitizeLiveTrackSection({ ...sec, ...patch }) : sec),
            },
          }
        }),

      removeManualSection: (trackId, id) =>
        set((s) => {
          const existing = s.manualTrackSectionsByTrackId[trackId] ?? []
          const isSelectedForTrack = s.selectedSectionByTrackId[trackId] === id
          return {
            manualTrackSectionsByTrackId: {
              ...s.manualTrackSectionsByTrackId,
              [trackId]: existing.filter((sec) => sec.id !== id),
            },
            selectedSectionId: s.selectedSectionId === id ? null : s.selectedSectionId,
            ...(isSelectedForTrack && {
              selectedSectionByTrackId: { ...s.selectedSectionByTrackId, [trackId]: null },
            }),
          }
        }),

      clearManualSectionsForTrack: (trackId) =>
        set((s) => {
          const { [trackId]: _removed, ...rest } = s.manualTrackSectionsByTrackId
          return { manualTrackSectionsByTrackId: rest }
        }),


      commitAutomaticSectionOverride: (trackId, originalSection, patch) =>
        set((s) => {
          const existing = s.manualTrackSectionsByTrackId[trackId] ?? []
          const originalId = originalSection.provenance?.originalId ?? originalSection.id
          const overrideIdx = existing.findIndex(section =>
            section.id === originalSection.id
            || section.provenance?.originalId === originalId,
          )
          const replacementProvenance = {
            ...originalSection.provenance,
            authority: 'manual_replacement' as const,
            originalId,
          }
          let newSections: ReactTrackSection[]
          if (overrideIdx >= 0) {
            // Update the existing user-edited-auto entry in place and repair
            // stale automatic provenance written by previous builds.
            newSections = existing.map((sec, i) =>
              i === overrideIdx
                ? sanitizeLiveTrackSection({
                    ...sec,
                    ...patch,
                    source: 'user-edited-auto' as const,
                    provenance: {
                      ...replacementProvenance,
                      ...sec.provenance,
                      authority: 'manual_replacement' as const,
                      originalId,
                    },
                  })
                : sec,
            )
          } else {
            // Create a fresh override that inherits all original metadata while
            // explicitly taking manual-replacement authority.
            const override = sanitizeLiveTrackSection({
              ...originalSection,
              ...patch,
              source: 'user-edited-auto',
              provenance: replacementProvenance,
            })
            newSections = [...existing, override]
          }
          return {
            manualTrackSectionsByTrackId: {
              ...s.manualTrackSectionsByTrackId,
              [trackId]: newSections,
            },
          }
        }),

      setActivePadId: (id) => {
        const destination = get().performancePads.find(pad => pad.id === id)?.destination
        if (destination && isNativePadDestination(destination)) {
          requestTextSceneNavigation(() => {
            activateNativePadDestination(get(), destination)
            set({ activePadId: id, performancePadTransition: null, ...clearPerformanceActionPatch() })
          })
          return
        }
        requestTextSceneNavigation(() => set((s) => {
          if (!id) return { activePadId: null, performancePadTransition: null }
          const pad = s.performancePads.find((p) => p.id === id)
          if (pad?.destination?.engineId === 'cinema2') {
            const workspace = activateCinema2LegacyDestination(s.cinema2Workspace, pad.destination)
            return workspace !== s.cinema2Workspace
              ? {
                  activePadId: id,
                  activeReactEngineId: 'cinema2' as const,
                  activeReactPresetId: null,
                  cinema2Workspace: workspace,
                  performancePadTransition: null,
                  ...clearPerformanceActionPatch(),
                }
              // The scene is missing or invalid and the stage did not change, so the lit pad must not change either.
              : {}
          }
          if (!pad?.presetId) return { activePadId: id }
          const safePresetId = replaceRetiredReactPresetId(pad.presetId) ?? pad.presetId
          const preset = s.reactPresets.find((p) => p.id === safePresetId && isSelectableReactEngineId(p.engine))
          if (!preset) return { activePadId: id, performancePadTransition: null }
          const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
          const currentTarget = getReactPresetControlValues(s)
          const from = resolvePerformancePadTransition(
            currentTarget,
            s.performancePadTransition,
            nowMs,
          )
          const presetPatch = buildPresetPatchForState(preset, s)
          const to = getPresetPatchControlValues(presetPatch)
          const durationMs = Math.max(0, pad.transitionTimeMs)

          return {
            activePadId: id,
            ...presetPatch,
            performancePadTransition: durationMs > 0
              ? { startedAtMs: nowMs, durationMs, from, to }
              : null,
          }
        }))
      },

      updatePerformancePad: (id, patch) =>
        set((s) => {
          let safePatch: Partial<ReactPerformancePad> = { ...patch }
          if ('destination' in patch && patch.destination) {
            const destinationIsValid = isNativePadDestination(patch.destination) || isLiveAutomationCueDestination(s.reactPresets, {
              presetId: null,
              destination: patch.destination,
            })
            safePatch = destinationIsValid
              ? { ...safePatch, presetId: null, destination: patch.destination }
              : { ...safePatch, presetId: null, destination: null, label: 'Empty', color: '#3a4650' }
          } else if ('presetId' in patch) {
            const requestedPresetId = patch.presetId
              ? replaceRetiredReactPresetId(patch.presetId) ?? patch.presetId
              : null
            const legacyDestination = requestedPresetId
              ? resolveCinema2LegacyDestination('cinematicPortal', requestedPresetId)
              : null
            const requestedPreset = requestedPresetId
              ? s.reactPresets.find(preset => preset.id === requestedPresetId && isSelectableReactEngineId(preset.engine))
              : null
            safePatch = legacyDestination
              ? { ...safePatch, presetId: null, destination: legacyDestination }
              : requestedPreset
                ? { ...safePatch, presetId: requestedPreset.id, destination: null }
                : { ...safePatch, presetId: null, destination: null, label: 'Empty', color: '#3a4650' }
          }
          return {
            performancePads: s.performancePads.map((pad) =>
              pad.id === id ? { ...pad, ...safePatch } : pad,
            ),
          }
        }),

      addOscillatorFontAsset: (asset) =>
        set((s) => {
          if (s.oscillatorFontAssets.some(a => a.id === asset.id)) return {}
          return { oscillatorFontAssets: [...s.oscillatorFontAssets, asset] }
        }),

      renameOscillatorFontAsset: async (id, name) => {
        const nextName = name.trim()
        if (!nextName || !useReactStore.getState().oscillatorFontAssets.some(asset => asset.id === id)) return false
        const { error } = await updateFontAssetName(id, nextName)
        if (error) return false
        set(state => ({
          oscillatorFontAssets: state.oscillatorFontAssets.map(asset =>
            asset.id === id ? { ...asset, name: nextName } : asset),
        }))
        return true
      },

      updateOscillatorFontAssetMetadata: async (id, patch) => {
        const nextName = patch.name.trim()
        if (!nextName || !useReactStore.getState().oscillatorFontAssets.some(asset => asset.id === id)) return false
        const nextPatch = {
          name: nextName,
          tags: normalizeTags(patch.tags),
          collectionIds: Array.from(new Set(patch.collectionIds)),
        }
        const { error } = await updateFontAssetMetadata(id, nextPatch)
        set({ fontMetadataError: error ?? null })
        if (error) return false
        set(state => ({
          oscillatorFontAssets: state.oscillatorFontAssets.map(asset =>
            asset.id === id ? { ...asset, ...nextPatch } : asset),
        }))
        return true
      },

      removeOscillatorFontAsset: async (id) => {
        const asset = useReactStore.getState().oscillatorFontAssets.find(a => a.id === id)
        if (!asset) return

        if (useReactStore.getState().fontRemovePending === id) return

        set({ fontRemovePending: id, fontRemoveError: null })

        try {
          // Delete DB row first — keep everything intact if this fails
          const { error: dbErr } = await deleteFontAsset(id)
          if (dbErr) {
            set({ fontRemovePending: null, fontRemoveError: `Could not delete font record: ${dbErr}` })
            return
          }

          // Remove Storage object — best-effort, row is already gone
          const { error: storageErr } = await removeFontFile(asset.storagePath)

          // Evict parsed font, ArrayBuffer, and CSS preview (document.fonts is updated
          // reactively by the UI effect when oscillatorFontAssets changes below)
          evictFontFromCache(id)

          set((s) => ({
            fontRemovePending: null,
            fontRemoveError: storageErr
              ? `Font deleted; storage cleanup failed: ${storageErr}`
              : null,
            oscillatorFontAssets: s.oscillatorFontAssets.filter(a => a.id !== id),
          }))
        } catch (e) {
          set({ fontRemovePending: null, fontRemoveError: `Unexpected error: ${(e as Error).message}` })
        }
      },

      clearOscillatorFontAssets: () => set({ oscillatorFontAssets: [] }),

      uploadOscillatorFont: async (file, details) => {
        if (!supabaseConfigured) {
          set({ fontUploadError: 'Supabase is not configured' })
          return null
        }

        set({ fontUploadPending: true, fontUploadError: null })

        let inspectedId: string | undefined
        try {
          // 1. Require an authenticated user
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) {
            set({ fontUploadPending: false, fontUploadError: 'Sign in to upload fonts' })
            return null
          }
          const userId = user.id

          // 2. Validate, size-check, and parse with opentype.js; pre-populates runtime cache under FNV id
          let inspected: Awaited<ReturnType<typeof inspectFontFile>>
          try {
            inspected = await inspectFontFile(file)
          } catch (e) {
            set({ fontUploadPending: false, fontUploadError: (e as Error).message })
            return null
          }
          inspectedId = inspected.id
          // The caller may rename the font and file it under tags/collections; otherwise the name comes from the font itself.
          const displayName = details?.name?.trim().replace(/\s+/g, ' ').slice(0, 160) || inspected.name
          const tags = normalizeTags(details?.tags ?? [])
          const collectionIds = Array.from(new Set(details?.collectionIds ?? []))

          // 3. Build a safe storage path: userId/UUID/<normalized>.  file.name is
          //    preserved in the DB file_name column but never placed in the path.
          const storageFileName = SAFE_FONT_FILENAME[inspected.mimeType]
          if (!storageFileName) {
            evictFontFromCache(inspected.id)
            set({ fontUploadPending: false, fontUploadError: 'Unsupported font format' })
            return null
          }
          const storagePath = `${userId}/${crypto.randomUUID()}/${storageFileName}`

          // 4. Upload binary to font-assets bucket
          const { error: uploadErr } = await uploadFontFile(storagePath, file, inspected.mimeType)
          if (uploadErr) {
            evictFontFromCache(inspected.id)
            set({ fontUploadPending: false, fontUploadError: `Upload failed: ${uploadErr}` })
            return null
          }

          // 5. Insert metadata row into font_assets
          const { id: dbId, error: insertErr } = await createFontAsset({
            user_id:           userId,
            name:              displayName,
            file_name:         inspected.fileName,
            font_family_name:  inspected.fontFamilyName ?? null,
            storage_path:      storagePath,
            mime_type:         inspected.mimeType,
            file_size:         inspected.fileSize,
            tags:              tags,
            collection_ids:    collectionIds,
            // Sent only when filled in, so a plain upload does not depend on migration 0082.
            ...(details?.description?.trim() ? { description: details.description.trim() } : {}),
          })

          // 6. Roll back storage object on insert failure
          if (insertErr || !dbId) {
            await removeFontFile(storagePath)
            evictFontFromCache(inspected.id)
            set({
              fontUploadPending: false,
              fontUploadError:   `Database insert failed: ${insertErr ?? 'unknown error'}`,
            })
            return null
          }

          // 7. Build the cloud metadata asset record using the database UUID as id
          const asset: OscillatorFontAsset = {
            id:             dbId,
            name:           displayName,
            fileName:       inspected.fileName,
            fontFamilyName: inspected.fontFamilyName,
            storagePath,
            mimeType:       inspected.mimeType,
            fileSize:       inspected.fileSize,
            createdAt:      new Date().toISOString(),
            tags,
            collectionIds,
          }

          // 8. Move runtime cache from the temporary FNV id to the canonical DB UUID
          storeFontRuntime(dbId, inspected.font, inspected.buffer)
          evictFontFromCache(inspected.id)

          // 9. Add to the Font Library
          set((s) => s.oscillatorFontAssets.some(a => a.id === dbId)
            ? { fontUploadPending: false }
            : { fontUploadPending: false, fontUploadError: null, oscillatorFontAssets: [...s.oscillatorFontAssets, asset] })
          return dbId
        } catch (e) {
          if (inspectedId) evictFontFromCache(inspectedId)
          set({ fontUploadPending: false, fontUploadError: `Unexpected error: ${(e as Error).message}` })
          return null
        }
      },

      loadOscillatorFonts: async () => {
        if (!supabaseConfigured) {
          set({ fontLoadError: 'Supabase is not configured' })
          return
        }

        // Skip if a load is already in-flight or has already completed this session
        const { fontsLoadState } = useReactStore.getState()
        if (fontsLoadState === 'loading' || fontsLoadState === 'loaded') return

        set({ fontsLoadState: 'loading', fontLoadError: null })

        try {
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) {
            set({ fontsLoadState: 'error', fontLoadError: 'Sign in to load fonts' })
            return
          }

          const { rows, error } = await listFontAssets(user.id)
          if (error) {
            set({ fontsLoadState: 'error', fontLoadError: error })
            return
          }

          const assets: OscillatorFontAsset[] = rows.map(row => ({
            id:             row.id,
            name:           row.name,
            fileName:       row.file_name,
            fontFamilyName: row.font_family_name ?? undefined,
            storagePath:    row.storage_path,
            mimeType:       row.mime_type,
            fileSize:       row.file_size,
            createdAt:      row.created_at,
            tags:           row.tags ?? [],
            collectionIds:  row.collection_ids ?? [],
          }))

          set({ fontsLoadState: 'loaded', fontLoadError: null, oscillatorFontAssets: assets })
        } catch (e) {
          set({ fontsLoadState: 'error', fontLoadError: `Unexpected error: ${(e as Error).message}` })
        }
      },

      // ── Generic visual performance actions ─────────────────────────────────

      triggerPerformanceAction: (actionId, requestedToggleState) =>
        set(s => {
          const action = getReactPerformanceAction(actionId)
          const target = resolveActivePerformanceActionTarget(s)
          if (!action || !isReactPerformanceActionCompatible(action, target)) return {}

          const sequence = s.performanceActionSeq + 1
          const triggeredAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
          let toggleState: boolean | undefined
          let toggleStates = s.performanceActionToggleStates
          if (action.behavior === 'toggle') {
            toggleState = requestedToggleState ?? !Boolean(toggleStates[action.id])
            toggleStates = { ...toggleStates }
            if (toggleState && action.exclusiveGroup) {
              for (const candidate of REACT_VISUAL_PERFORMANCE_ACTIONS) {
                if (candidate.exclusiveGroup === action.exclusiveGroup) toggleStates[candidate.id] = false
              }
            }
            toggleStates[action.id] = toggleState
          }

          const event: ReactPerformanceActionEvent = {
            actionId: action.id,
            sequence,
            target,
            triggeredAtMs,
            ...(toggleState == null ? {} : { toggleState }),
          }
          const eventPatch = {
            performanceActionSeq: sequence,
            performanceActionEvent: event,
            performanceActionEvents: [...s.performanceActionEvents, event].slice(-MAX_PERFORMANCE_ACTION_EVENTS),
            performanceActionToggleStates: toggleStates,
          }

          if (action.canvasAction === 'selectPreset' && action.canvasPresetId) {
            const preset = CANVAS_PRESET_BY_ID[action.canvasPresetId] ?? CANVAS_PRESET_BY_ID[DEFAULT_CANVAS_PRESET_ID]
            return {
              ...eventPatch,
              activeReactEngineId: 'canvas' as const,
              activeReactPresetId: null,
              activePadId: null,
              selectedCanvasPresetId: preset.id,
              canvasPresetSettings: normalizeCanvasPresetSettings(preset.settings),
              canvasPresetOverride: {
                source: 'manual' as const,
                presetId: preset.id,
                label: 'Performance pad scene',
              },
              performancePadTransition: null,
            }
          }

          if (action.canvasAction === 'restartClip') {
            return {
              ...eventPatch,
              activeReactEngineId: 'canvas' as const,
              activeReactPresetId: null,
              activePadId: null,
              canvasVideoRestartRevision: s.canvasVideoRestartRevision + 1,
              performancePadTransition: null,
            }
          }

          return eventPatch
        }),

      clearPerformanceActions: () => set(clearPerformanceActionPatch()),


      // ── React preset automation cues ────────────────────────────────────────

      getPresetAutomationCuesForTrack: (trackId) =>
        [...(get().presetAutomationCuesByTrackId[trackId] ?? [])].sort((a, b) => a.timeSec - b.timeSec),

      addPresetAutomationCue: (trackId, cue) =>
        set((s) => {
          const existing = s.presetAutomationCuesByTrackId[trackId] ?? []
          const migratedCue = migrateLegacyPresetAutomationCuesToCinema2(
            { [trackId]: [cue] },
            resolveCinema2SourceForLegacyComposition,
          )[trackId]?.[0] ?? cue
          if (existing.some(c => c.id === cue.id) || !isLiveAutomationCueDestination(s.reactPresets, migratedCue)) return {}
          const safe: ReactPresetAutomationCue = { ...migratedCue, timeSec: Math.max(0, migratedCue.timeSec) }
          return {
            presetAutomationCuesByTrackId: {
              ...s.presetAutomationCuesByTrackId,
              [trackId]: [...existing, safe],
            },
          }
        }),

      updatePresetAutomationCue: (trackId, id, patch) =>
        set((s) => {
          const existing = s.presetAutomationCuesByTrackId[trackId] ?? []
          return {
            presetAutomationCuesByTrackId: {
              ...s.presetAutomationCuesByTrackId,
              [trackId]: existing.map((c) => {
                if (c.id !== id) return c
                const merged = { ...c, ...patch }
                const migrated = migrateLegacyPresetAutomationCuesToCinema2(
                  { [trackId]: [merged] },
                  resolveCinema2SourceForLegacyComposition,
                )[trackId]?.[0] ?? merged
                if (!isLiveAutomationCueDestination(s.reactPresets, migrated)) return c
                return { ...migrated, timeSec: Math.max(0, migrated.timeSec) }
              }),
            },
          }
        }),

      removePresetAutomationCue: (trackId, id) =>
        set((s) => {
          const existing = s.presetAutomationCuesByTrackId[trackId] ?? []
          return {
            presetAutomationCuesByTrackId: {
              ...s.presetAutomationCuesByTrackId,
              [trackId]: existing.filter((c) => c.id !== id),
            },
          }
        }),

      clearPresetAutomationCuesForTrack: (trackId) =>
        set((s) => {
          const { [trackId]: _removed, ...rest } = s.presetAutomationCuesByTrackId
          return { presetAutomationCuesByTrackId: rest }
        }),

      // ── PixGrid action cues ───────────────────────────────────────────────────

      getPixGridActionCuesForTrack: (trackId) =>
        sortPixGridActionCues(get().pixGridActionCuesByTrackId[trackId] ?? []),

      addPixGridActionCue: (trackId, cue) =>
        set((s) => {
          const existing = s.pixGridActionCuesByTrackId[trackId] ?? []
          if (existing.length >= MAX_PIX_GRID_ACTION_CUES_PER_TRACK) return {}
          if (!(trackId in s.pixGridActionCuesByTrackId) && Object.keys(s.pixGridActionCuesByTrackId).length >= MAX_PIX_GRID_ACTION_CUE_TRACKS) return {}
          if (existing.some(candidate => candidate.id === cue.id)) return {}
          const normalized = normalizePixGridActionCue(cue, existing.length)
          if (!normalized) return {}
          return {
            pixGridActionCuesByTrackId: {
              ...s.pixGridActionCuesByTrackId,
              [trackId]: sortPixGridActionCues([...existing, normalized]),
            },
          }
        }),

      updatePixGridActionCue: (trackId, id, patch) =>
        set((s) => {
          const existing = s.pixGridActionCuesByTrackId[trackId] ?? []
          const index = existing.findIndex(cue => cue.id === id)
          if (index < 0) return {}
          const normalized = normalizePixGridActionCue({
            ...existing[index],
            ...patch,
            id,
            engineId: 'pixGrid',
          }, existing[index].order)
          if (!normalized) return {}
          const next = existing.slice()
          next[index] = normalized
          return {
            pixGridActionCuesByTrackId: {
              ...s.pixGridActionCuesByTrackId,
              [trackId]: sortPixGridActionCues(next),
            },
          }
        }),

      duplicatePixGridActionCue: (trackId, id) => {
        let duplicatedId: string | null = null
        set((s) => {
          const existing = s.pixGridActionCuesByTrackId[trackId] ?? []
          if (existing.length >= MAX_PIX_GRID_ACTION_CUES_PER_TRACK) return {}
          const source = existing.find(cue => cue.id === id)
          if (!source) return {}
          duplicatedId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `pixgrid-cue-${Date.now()}-${existing.length}`
          const duplicated = normalizePixGridActionCue({
            ...source,
            id: duplicatedId,
            label: `${source.label} Copy`,
            order: Math.max(...existing.map(cue => cue.order), -1) + 1,
          }, existing.length)
          if (!duplicated) {
            duplicatedId = null
            return {}
          }
          return {
            pixGridActionCuesByTrackId: {
              ...s.pixGridActionCuesByTrackId,
              [trackId]: sortPixGridActionCues([...existing, duplicated]),
            },
          }
        })
        return duplicatedId
      },

      removePixGridActionCue: (trackId, id) =>
        set((s) => {
          const existing = s.pixGridActionCuesByTrackId[trackId] ?? []
          const next = existing.filter(cue => cue.id !== id)
          if (next.length === existing.length) return {}
          const { [trackId]: _removed, ...rest } = s.pixGridActionCuesByTrackId
          return {
            pixGridActionCuesByTrackId: next.length > 0
              ? { ...s.pixGridActionCuesByTrackId, [trackId]: next }
              : rest,
          }
        }),

      clearPixGridActionCuesForTrack: (trackId) =>
        set((s) => {
          if (!(trackId in s.pixGridActionCuesByTrackId)) return {}
          const { [trackId]: _removed, ...rest } = s.pixGridActionCuesByTrackId
          return { pixGridActionCuesByTrackId: rest }
        }),

      resetCurrentEngineSettings: () =>
        set((s) => {
          const sharedDefaults = {
            reactIntensity:       0.7,
            reactMotion:          0.5,
            reactGlow:            0.65,
            reactBassReactivity:  0.8,
            reactTrailDecay:      0.08,
            reactFogDensity:      0.5,
            reactParticleDensity: 0.5,
            performancePadTransition: null,
            ...clearPerformanceActionPatch(),
          }

          if (s.activeReactEngineId === 'cinematicPortal' && s.activeReactPresetId) {
            const { [s.activeReactPresetId]: _removed, ...rest } = s.cinematicConfigsByPresetId
            void _removed
            return { ...sharedDefaults, cinematicConfigsByPresetId: rest }
          }



          if (s.activeReactEngineId === 'pixGrid') {
            return {
              ...sharedDefaults,
              pixGridState: resetPixGridStatePreservingSelection(s.pixGridState),
            }
          }

          if (s.activeReactEngineId === 'headliner') {
            return {
              ...sharedDefaults,
              headlinerSettings: normalizeHeadlinerSettings(DEFAULT_HEADLINER_SETTINGS),
            }
          }

          if (s.activeReactEngineId === 'xyScope') {
            return {
              ...sharedDefaults,
              xyScopeSettings: normalizeXyScopeSettings(DEFAULT_XY_SCOPE_SETTINGS),
            }
          }

          if (s.activeReactEngineId === 'canvas') {
            revokeCanvasMediaObjectUrls(s.canvasMediaItems)
            return {
              ...sharedDefaults,
              canvasEngineSettings: { ...DEFAULT_CANVAS_ENGINE_SETTINGS },
              canvasMediaItems: [],
              canvasMediaTimingById: {},
              selectedCanvasMediaId: null,
              activeCanvasMediaId: null,
              selectedCanvasPresetId: DEFAULT_CANVAS_PRESET_ID,
              canvasPresetSettings: { ...DEFAULT_CANVAS_PRESET_SETTINGS },
              canvasPresetOverride: DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
              cinema2Workspace: reconcileCinema2PoolReferences(s.cinema2Workspace, DEFAULT_CANVAS_ORCHESTRATION_SETTINGS.mediaPools),
              canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(DEFAULT_CANVAS_ORCHESTRATION_SETTINGS),
              selectedCanvasLayerId: null,
              canvasControlScope: { kind: 'canvas' },
              canvasOrchestrationEditingLayerRole: 'hero',
              canvasVideoRestartRevision: s.canvasVideoRestartRevision + 1,
            }
          }

          return sharedDefaults
        }),

      resetReactViewPreferences: () =>
        requestTextSceneNavigation(() => set((s) => {
          const startupPatch = {
            activeReactPresetId: INITIAL_PRESET_ID,
            activeReactEngineId: INITIAL_ENGINE_ID,
            ...clearPerformanceActionPatch(),
          }

          return {
            ...startupPatch,
            selectedSectionId: null,
            selectedSectionByTrackId: {},
            showManagerEditingShowId: null,
            canvasShowManagerEditingShowId: null,
            canvasShowManagerEditingSectionId: null,
            canvasShowManagerEditingElementId: null,
            canvasShowManagerUndoStack: [],
            canvasShowManagerRedoStack: [],
            canvasShowManagerHistoryTransaction: null,
            activePadId: null,
            glyphLostNotice: null,
            performancePadTransition: null,
          }
        })),

      clearReactProjectContent: () =>
        requestTextSceneNavigation(() => set((s) => {
          const repairedSelection = repairReactEnginePresetSelection(
            s.activeReactPresetId,
            s.activeReactEngineId,
            DEFAULT_REACT_PRESETS,
          )
          revokeCanvasMediaObjectUrls(s.canvasMediaItems)
          return {
            ...repairedSelection,
            pendingCinemaLegacySelectionMigration: null,
            cinema2Workspace: createEmptyCinema2WorkspaceDocument(),
            reactPresets: DEFAULT_REACT_PRESETS,
            pixGridState: createDefaultPixGridState(),
            pixGridUndoStack: [],
            pixGridRedoStack: [],
            pixGridHistoryTransaction: null,
            pixGridDecks: [],
            pixGridDeckProjectEpoch: s.pixGridDeckProjectEpoch + 1,
            pixGridDeckUndoStack: [],
            pixGridDeckRedoStack: [],
            pixGridDeckHistoryTransaction: null,
            cinematicConfigsByPresetId: {},
            cinematicSeedLocksByPresetId: {},
            headlinerSettings: normalizeHeadlinerSettings(DEFAULT_HEADLINER_SETTINGS),
            xyScopeSettings: normalizeXyScopeSettings(DEFAULT_XY_SCOPE_SETTINGS),
            canvasEngineSettings: { ...DEFAULT_CANVAS_ENGINE_SETTINGS },
            canvasMediaItems: [],
            canvasMediaTimingById: {},
            selectedCanvasMediaId: null,
            activeCanvasMediaId: null,
            selectedCanvasPresetId: DEFAULT_CANVAS_PRESET_ID,
            canvasPresetSettings: { ...DEFAULT_CANVAS_PRESET_SETTINGS },
            canvasPresetOverride: DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
            canvasOrchestrationSettings: normalizeCanvasOrchestrationSettings(DEFAULT_CANVAS_ORCHESTRATION_SETTINGS),
            selectedCanvasLayerId: null,
            canvasControlScope: { kind: 'canvas' },
            canvasOrchestrationEditingLayerRole: 'hero',
            canvasVideoRestartRevision: s.canvasVideoRestartRevision + 1,
            showManagerShows: [],
            showManagerEditingShowId: null,
            canvasShowManagerShows: [],
            canvasShowManagerActiveShowId: null,
            canvasShowManagerEditingShowId: null,
            canvasShowManagerEditingSectionId: null,
            canvasShowManagerEditingElementId: null,
            canvasShowManagerUndoStack: [],
            canvasShowManagerRedoStack: [],
            canvasShowManagerHistoryTransaction: null,
            manualTrackSectionsByTrackId: {},
            selectedSectionId: null,
            selectedSectionByTrackId: {},
            suppressedAutoSectionsByTrackId: {},
            presetAutomationCuesByTrackId: {},
            pixGridActionCuesByTrackId: {},
            soundDrawingLayersByTrackId: {},
            soundDrawingClipsByTrackId: {},
            performancePads: migrateLegacyPerformancePadsToCinema2(DEFAULT_PERFORMANCE_PADS),
            activePadId: null,
            performancePadTransition: null,
            ...clearPerformanceActionPatch(),
          }
        })),

      // Legacy compatibility only. The React UI uses the three scoped actions above.
      resetReactView: () => {
        if (blockTextSceneNavigation(() => get().resetReactView())) return
        const previousCanvasItems = get().canvasMediaItems
        revokeCanvasMediaObjectUrls(previousCanvasItems)
        set({
          activeReactPresetId:          INITIAL_PRESET_ID,
          activeReactEngineId:          INITIAL_ENGINE_ID,
          pendingCinemaLegacySelectionMigration: null,
          cinema2Workspace:             createEmptyCinema2WorkspaceDocument(),
          reactPresets:                 DEFAULT_REACT_PRESETS,
          pixGridState:                 createDefaultPixGridState(),
          pixGridUndoStack:             [],
          pixGridRedoStack:             [],
          pixGridHistoryTransaction:    null,
          pixGridDecks:                 [],
          pixGridDeckProjectEpoch:       get().pixGridDeckProjectEpoch + 1,
          pixGridDeckUndoStack:         [],
          pixGridDeckRedoStack:         [],
          pixGridDeckHistoryTransaction: null,
          cinematicConfigsByPresetId:   {},
          cinematicSeedLocksByPresetId: {},
          cinematicWorldsUiMode:        'simple',
          headlinerSettings:             normalizeHeadlinerSettings(DEFAULT_HEADLINER_SETTINGS),
          xyScopeSettings:               normalizeXyScopeSettings(DEFAULT_XY_SCOPE_SETTINGS),
          canvasEngineSettings:         { ...DEFAULT_CANVAS_ENGINE_SETTINGS },
          canvasMediaItems:             [],
          canvasMediaTimingById:        {},
          selectedCanvasMediaId:        null,
          activeCanvasMediaId:          null,
          selectedCanvasPresetId:       DEFAULT_CANVAS_PRESET_ID,
          canvasPresetSettings:         { ...DEFAULT_CANVAS_PRESET_SETTINGS },
          canvasPresetOverride:         DEFAULT_CANVAS_PRESET_OVERRIDE_STATE,
          canvasOrchestrationSettings:  normalizeCanvasOrchestrationSettings(DEFAULT_CANVAS_ORCHESTRATION_SETTINGS),
          selectedCanvasLayerId:        null,
          canvasVideoRestartRevision:   get().canvasVideoRestartRevision + 1,
          showManagerShows:             [],
          showManagerEditingShowId:     null,
          canvasShowManagerShows:       [],
          canvasShowManagerActiveShowId: null,
          canvasShowManagerEditingShowId: null,
          canvasShowManagerEditingSectionId: null,
          canvasShowManagerEditingElementId: null,
          canvasShowManagerUndoStack:   [],
          canvasShowManagerRedoStack:   [],
          canvasShowManagerHistoryTransaction: null,
          manualTrackSectionsByTrackId: {},
          selectedSectionId:            null,
          selectedSectionByTrackId:     {},
          suppressedAutoSectionsByTrackId: {},
          presetAutomationCuesByTrackId: {},
          pixGridActionCuesByTrackId: {},
          performancePads:           migrateLegacyPerformancePadsToCinema2(DEFAULT_PERFORMANCE_PADS),
          activePadId:               null,
          performanceActionEvent:           null,
          performanceActionEvents:          [],
          performanceActionToggleStates:    {},
          reactIntensity:       0.7,
          reactMotion:          0.5,
          reactGlow:            0.65,
          reactBassReactivity:  0.8,
          reactTrailDecay:      0.08,
          reactFogDensity:      0.5,
          reactParticleDensity: 0.5,
          performancePadTransition: null,
        })
      },
    }),
    {
      name: REACT_STORE_PERSISTENCE_NAME,
      version: REACT_STORE_PERSISTENCE_VERSION,
      storage: reactPersistStorage,
      migrate: migrateReactStore,
      partialize: reactStorePartialize,
      merge: mergeReactStoreState,
    },
  ),
)

registerAccountScopedStore(REACT_STORE_PERSISTENCE_NAME, useReactStore)

// ── The user's Auto Performance default (Settings > System Settings) ──────────
// The default decides every Auto Performance toggle the React view owns outside Cinema 2.0 when the app loads, when a preset or engine is
// chosen, and whenever the setting changes. A toggle flipped by hand lasts until the next of those.
function applyUserAutoPerformanceDefault(value: boolean | null = getAutoPerformanceUserDefault()): void {
  if (value === null) return
  const state = useReactStore.getState()
  const patch = applyAutoPerformanceDefaultToReactState(state, value)
  if (!patch) return
  useReactStore.setState(patch as Partial<ReactStoreState>)
}

subscribeAutoPerformanceUserDefault(value => applyUserAutoPerformanceDefault(value))
useReactStore.persist.onFinishHydration(() => applyUserAutoPerformanceDefault())
if (useReactStore.persist.hasHydrated()) applyUserAutoPerformanceDefault()
useReactStore.subscribe((state, previous) => {
  const selectionChanged = state.activeReactPresetId !== previous.activeReactPresetId
    || state.activeReactEngineId !== previous.activeReactEngineId
    || state.selectedCanvasPresetId !== previous.selectedCanvasPresetId
  if (selectionChanged) applyUserAutoPerformanceDefault()
})

// ── "Auto-enable BPM Sync" (Settings > System Settings) ──────────────────────
// Off: no scene starts with BPM Sync on, whether it is loaded or chosen. Turning the setting back on puts every toggle back as authored.
function applyUserBpmSyncDefault(enabled: boolean): void {
  const state = useReactStore.getState()
  const patch = applyBpmSyncDefaultToReactState(state, enabled, CANVAS_PRESET_BY_ID[state.selectedCanvasPresetId]?.settings)
  // HEADLINER reads the setting when it resolves a preset, so it only needs telling that something changed.
  useReactStore.setState({ ...patch, headlinerSettings: { ...state.headlinerSettings } } as Partial<ReactStoreState>)
}
function keepBpmSyncOffWhenNotAutoEnabled(): void {
  if (!getBpmSyncAutoEnable()) applyUserBpmSyncDefault(false)
}

subscribeBpmSyncAutoEnable(applyUserBpmSyncDefault)
useReactStore.persist.onFinishHydration(keepBpmSyncOffWhenNotAutoEnabled)
if (useReactStore.persist.hasHydrated()) keepBpmSyncOffWhenNotAutoEnabled()
useReactStore.subscribe((state, previous) => {
  const sceneChanged = state.activeReactPresetId !== previous.activeReactPresetId
    || state.activeReactEngineId !== previous.activeReactEngineId
    || state.selectedCanvasPresetId !== previous.selectedCanvasPresetId
    || state.xyScopeSettings.presetId !== previous.xyScopeSettings.presetId
    || state.pixGridState.selectedPresetId !== previous.pixGridState.selectedPresetId
  if (sceneChanged) keepBpmSyncOffWhenNotAutoEnabled()
})

import { describe, expect, it } from 'vitest'
import { validateCanvasPerformanceShows } from './canvasPerformance/CanvasPerformanceValidation'
import { CANVAS_PERFORMANCE_SHOWS } from './canvasPerformance/CanvasPerformanceShows'
import {
  clearAllSharedPerformanceDiagnostics,
  getSharedPerformanceDiagnostics,
  publishSharedPerformanceDiagnostics,
  retainSharedPerformanceDiagnosticsEngine,
} from './SharedPerformanceDiagnosticsStore'

const snapshot = (engine: 'pixGrid' | 'canvas') => ({
  engine,
  active: true,
  performanceShow: 'Show',
  scene: 'Scene',
  section: 'drop',
  sectionFamily: 'drop-family',
  sectionOccurrence: 1,
  dropOccurrence: 1,
  phraseIndex: 0,
  barWithinSection: 0,
  fourBarStage: 1,
  eightBarStage: 1,
  sixteenBarStage: 1,
  motifOrComposition: 'Motif',
  activeLayers: [],
  activeEventEnvelopes: [],
  recentActions: [],
  continuousRoutes: [],
  upcomingSemanticMoment: null,
  lockedParameters: [],
  fallbackState: null,
  capabilityLimitations: [],
  confidenceLimitations: [],
  resourceLimitDecisions: [],
  engineDetails: [],
  runtimeIdentity: 'runtime',
})

describe('final authored performance validation', () => {
  it('keeps every built-in show uniquely identified and free of validation errors', () => {
    expect(new Set(CANVAS_PERFORMANCE_SHOWS.map(show => show.id)).size).toBe(CANVAS_PERFORMANCE_SHOWS.length)
    expect(validateCanvasPerformanceShows().filter(issue => issue.severity === 'error')).toEqual([])
  })

  it('drops inactive-engine diagnostics on engine switches', () => {
    clearAllSharedPerformanceDiagnostics()
    publishSharedPerformanceDiagnostics(snapshot('pixGrid'))
    publishSharedPerformanceDiagnostics(snapshot('canvas'))
    retainSharedPerformanceDiagnosticsEngine('canvas')
    expect(getSharedPerformanceDiagnostics('pixGrid')).toBeNull()
    expect(getSharedPerformanceDiagnostics('canvas')?.active).toBe(true)
    retainSharedPerformanceDiagnosticsEngine(null)
    expect(getSharedPerformanceDiagnostics('canvas')).toBeNull()
  })
})

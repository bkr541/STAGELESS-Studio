import { describe, expect, it } from 'vitest'
import { drawCinemaPortal, drawCanvasBloom, drawHeadlinerEchoes } from './AuthCinemaStillScenes'

function recordingContext() {
  const commands: unknown[][] = []
  const gradient = { addColorStop: (...args: unknown[]) => commands.push(['stop', ...args]) }
  const state = new Map<PropertyKey, unknown>()
  const context = new Proxy({}, {
    get: (_, key) => state.has(key) ? state.get(key) : (...args: unknown[]) => {
      if (key === 'drawImage') throw new Error('AUTH scenes must not draw bitmap artwork')
      for (const arg of args) if (typeof arg === 'number' && !Number.isFinite(arg)) throw new Error(`Invalid ${String(key)} coordinate`)
      commands.push([key, ...args])
      if (String(key).startsWith('create')) return gradient
    },
    set: (_, key, value) => { state.set(key,value); commands.push(['set',key,value === gradient ? 'gradient' : value]); return true },
  }) as CanvasRenderingContext2D
  return { context, commands }
}

for (const [name,draw] of Object.entries({ cinema: drawCinemaPortal, canvas: drawCanvasBloom, headliner: drawHeadlinerEchoes })) {
  describe(`${name} procedural AUTH scene`, () => {
    it('renders deterministically for reduced motion, changes geometry over time, and never draws bitmaps', () => {
      const render = (t: number, beat = 0) => {
        const { context, commands } = recordingContext()
        draw(context,430,620,{t,beat,energy:.5},.7)
        expect(commands.filter(c => c[0] === 'save').length).toBe(commands.filter(c => c[0] === 'restore').length)
        return commands
      }
      const first = render(.6)
      expect(render(.6)).toEqual(first)
      expect(render(2,1)).not.toEqual(first)
      expect(first.some(c => c[0] === 'fill')).toBe(true)
    })
    it('keeps coordinates finite across preview sizes and pulse extremes', () => {
      for(const [w,h] of [[1,1],[375,700],[1100,620]]) for(const beat of [0,1]) {
        const { context } = recordingContext()
        expect(() => draw(context,w,h,{t:100,beat,energy:beat},1)).not.toThrow()
      }
    })
  })
}

it('keeps the foreground DJ and CDJ geometry stationary while the background traces change', () => {
  const render = (t: number) => {
    const { context, commands } = recordingContext()
    drawHeadlinerEchoes(context,430,620,{t,beat:.5,energy:.5},1)
    const foreground = commands.findIndex(c => c[0] === 'set' && c[1] === 'fillStyle' && c[2] === '#041923')
    expect(foreground).toBeGreaterThan(0)
    return { background: commands.slice(0,foreground), foreground: commands.slice(foreground) }
  }
  const first = render(1), next = render(2)
  expect(next.foreground).toEqual(first.foreground)
  expect(next.background).not.toEqual(first.background)
})

import { flushSync } from 'react-dom'
import { NavMedallionIcon, type NavMedallionKind } from '../../../components/vyzualz/navMedallionIcons'
import { createRoot } from 'react-dom/client'
import { strToU8, zipSync } from 'fflate'
import { ICON_CATALOG, type IconEntry } from './iconCatalog'
import { activeDrawing, ICON_STATES, stateInk, type IconState } from './IconStates'

/** What a stylesheet may have set on an icon, which a standalone file would otherwise lose. */
const PAINT = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity'] as const

/** The rendered <svg> as a file of its own: stylesheet paint written onto the elements, `currentColor` resolved to the host's colour. */
function standalone(svg: SVGSVGElement, spin = false): string {
  const clone = svg.cloneNode(true) as SVGSVGElement
  const originals = [svg, ...svg.querySelectorAll('*')], copies = [clone, ...clone.querySelectorAll('*')]
  let turn = ''
  originals.forEach((original, i) => {
    const style = getComputedStyle(original), copy = copies[i] as SVGElement
    for (const property of PAINT) {
      const value = style.getPropertyValue(property)
      if (value) copy.setAttribute(property, value)
    }
    const transform = style.getPropertyValue('transform')
    // A transform on the <svg> itself would move the whole image, so it is applied to the drawing inside instead.
    if (transform && transform !== 'none') {
      if (i === 0) { turn = transform; copy.style.removeProperty('transform') } else { copy.style.transform = transform; copy.style.transformOrigin = style.getPropertyValue('transform-origin') }
    }
    // The same parts the app turns while loading, on the same 1.2s.
    if (spin && original.matches('.app-icon__signal, .app-icon__glyph')) {
      const turning = document.createElementNS(SVG, 'animateTransform')
      for (const [name, value] of Object.entries({ attributeName: 'transform', type: 'rotate', from: '0 16 16', to: '360 16 16', dur: '1.2s', repeatCount: 'indefinite' })) turning.setAttribute(name, value)
      copy.appendChild(turning)
    }
    for (const name of ['class', 'data-app-icon', 'data-media-type', 'data-health', 'aria-hidden']) copy.removeAttribute(name)
  })
  // The serializer declares the namespace itself; an authored attribute would declare it twice.
  clone.removeAttribute('xmlns')
  const box = clone.getAttribute('viewBox')?.split(/\s+/)
  if (box && !clone.hasAttribute('width')) { clone.setAttribute('width', box[2]!); clone.setAttribute('height', box[3]!) }
  const matrix = /^matrix\(([^)]+)\)$/.exec(turn)?.[1]
  if (matrix && box) {
    const [x, y] = [Number(box[0]) + Number(box[2]) / 2, Number(box[1]) + Number(box[3]) / 2]
    const group = document.createElementNS(SVG, 'g')
    group.setAttribute('transform', `translate(${x} ${y}) matrix(${matrix}) translate(${-x} ${-y})`)
    group.append(...clone.childNodes)
    clone.appendChild(group)
  }
  return new XMLSerializer().serializeToString(clone)
}

const SVG = 'http://www.w3.org/2000/svg'

/** `rgb()`, `rgba()` or `#rrggbb` as the hex and alpha every drawing tool reads, lit by a `brightness()` filter's factor. */
function colour(value: string, light: number): { hex: string; alpha: number } | null {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value), long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value)
  const parts = short ? short.slice(1).map(part => parseInt(part + part, 16)) : long ? long.slice(1).map(part => parseInt(part, 16))
    : /^rgba?\(([^)]+)\)$/.exec(value)?.[1]!.split(/[\s,/]+/).filter(Boolean).map(Number)
  if (!parts) return null
  const hex = `#${parts.slice(0, 3).map(part => Math.min(255, Math.round(part * light)).toString(16).padStart(2, '0')).join('')}`
  return { hex, alpha: parts[3] ?? 1 }
}
const round = (value: number) => String(Math.round(value * 1000) / 1000)

/**
 * One state's colours, fade and filter written into a standalone icon. `recolour` is for files, which the app draws in
 * the control's ink whatever colours they were saved with.
 */
function inState(source: string, state: IconState, recolour: boolean): string {
  const parsed = new DOMParser().parseFromString(source, 'image/svg+xml')
  const root = parsed.documentElement
  const light = Number(/brightness\(([\d.]+)\)/.exec(state.filter ?? '')?.[1] ?? 1)
  if (recolour) {
    const paint = (value: string) => /^(none|transparent)$|^url\(/.test(value.trim()) ? value : state.color
    // An unpainted shape is black by default, so the root carries the ink too.
    if (!root.hasAttribute('fill')) root.setAttribute('fill', state.color)
    for (const element of [root, ...root.querySelectorAll('*')]) {
      for (const name of ['fill', 'stroke']) if (element.hasAttribute(name)) element.setAttribute(name, paint(element.getAttribute(name)!))
      const rules = element.localName === 'style' ? element.textContent : element.getAttribute('style')
      if (!rules) continue
      const inked = rules.replace(/\b(fill|stroke)\s*:\s*([^;}]+)/g, (_, name: string, value: string) => {
        const ink = colour(paint(value), light)
        return ink ? `${name}:${ink.hex};${name}-opacity:${round(ink.alpha)}` : `${name}:${value}`
      })
      if (element.localName === 'style') element.textContent = inked
      else element.setAttribute('style', inked)
    }
  }
  for (const element of [root, ...root.querySelectorAll('*')]) for (const name of ['fill', 'stroke']) {
    const ink = colour(element.getAttribute(name) ?? '', light)
    if (!ink) continue
    element.setAttribute(name, ink.hex)
    const alpha = ink.alpha * Number(element.getAttribute(`${name}-opacity`) ?? 1)
    if (alpha < 1) element.setAttribute(`${name}-opacity`, round(alpha))
  }
  if (state.opacity !== undefined) root.setAttribute('opacity', round(state.opacity * Number(root.getAttribute('opacity') ?? 1)))
  // A glow or shadow has no plain SVG equivalent here; browsers read it from the style.
  if (state.filter?.includes('drop-shadow')) root.setAttribute('style', `${root.getAttribute('style') ?? ''};filter:${state.filter}`.replace(/^;/, ''))
  return new XMLSerializer().serializeToString(root)
}

/** The .svg of every entry and of each state it has (`name--hover.svg`), by path inside the export. */
export function iconFiles(entries: readonly IconEntry[], states: Readonly<Record<string, readonly IconState[]>> = ICON_STATES): Record<string, string> {
  const files: Record<string, string> = {}
  const host = document.createElement('div')
  // Off screen but rendered, so the stylesheets apply. Black ink: icons take the colour of the text around them.
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;color:#000;'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    // Every drawn icon at rest, then once per state inside that state's colours.
    const drawings = entries.filter(entry => !entry.svg).flatMap(entry => [
      { key: entry.id, ink: undefined, art: entry.preview() },
      ...(states[entry.id] ?? []).map(state => ({ key: `${entry.id} ${state.name}`, ink: stateInk(state), art: activeDrawing(entry, state) ? <NavMedallionIcon kind={entry.key as NavMedallionKind} size={27} active /> : entry.preview() })),
    ])
    flushSync(() => root.render(<>{drawings.map(drawing => <div key={drawing.key} data-icon={drawing.key} style={drawing.ink}>{drawing.art}</div>)}</>))
    const rendered = new Map([...host.querySelectorAll<HTMLElement>('[data-icon]')].map(node => [node.dataset.icon!, node.querySelector('svg')]))
    const draw = (entry: IconEntry, key: string, spin?: boolean) => {
      const svg = rendered.get(key)
      if (!svg) throw new Error(`${entry.name} could not be drawn.`)
      return standalone(svg, spin)
    }
    for (const entry of entries) {
      files[`${entry.id}.svg`] = entry.svg ?? draw(entry, entry.id)
      for (const state of states[entry.id] ?? []) {
        // A sidebar file icon whose open page has its own drawing uses that file, whether or not it is being exported too.
        const other = activeDrawing(entry, state) ? ICON_CATALOG.find(candidate => candidate.id === `${entry.id}Active`) : undefined
        const source = entry.svg ? other?.svg ?? entry.svg : draw(entry, `${entry.id} ${state.name}`, state.spin)
        files[`${entry.id}--${state.name.toLowerCase().replace(/ /g, '-')}.svg`] = inState(source, state, Boolean(entry.svg))
      }
    }
  } finally {
    root.unmount()
    host.remove()
  }
  return files
}

export function iconZip(entries: readonly IconEntry[]): Blob {
  const zipped = zipSync(Object.fromEntries(Object.entries(iconFiles(entries)).map(([path, svg]) => [path, strToU8(svg)])))
  return new Blob([zipped as Uint8Array<ArrayBuffer>], { type: 'application/zip' })
}

import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { strToU8, zipSync } from 'fflate'
import type { IconEntry } from './iconCatalog'

/** What a stylesheet may have set on an icon, which a standalone file would otherwise lose. */
const PAINT = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity'] as const

/** The rendered <svg> as a file of its own: stylesheet paint written onto the elements, `currentColor` resolved to the host's colour. */
function standalone(svg: SVGSVGElement): string {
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
    for (const name of ['class', 'data-app-icon', 'data-media-type', 'data-health', 'aria-hidden']) copy.removeAttribute(name)
  })
  // The serializer declares the namespace itself; an authored attribute would declare it twice.
  clone.removeAttribute('xmlns')
  const box = clone.getAttribute('viewBox')?.split(/\s+/)
  if (box && !clone.hasAttribute('width')) { clone.setAttribute('width', box[2]!); clone.setAttribute('height', box[3]!) }
  const matrix = /^matrix\(([^)]+)\)$/.exec(turn)?.[1]
  if (matrix && box) {
    const [x, y] = [Number(box[0]) + Number(box[2]) / 2, Number(box[1]) + Number(box[3]) / 2]
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    group.setAttribute('transform', `translate(${x} ${y}) matrix(${matrix}) translate(${-x} ${-y})`)
    group.append(...clone.childNodes)
    clone.appendChild(group)
  }
  return new XMLSerializer().serializeToString(clone)
}

/** The .svg of every entry, by path inside the export. */
export function iconFiles(entries: readonly IconEntry[]): Record<string, string> {
  const files: Record<string, string> = {}
  const host = document.createElement('div')
  // Off screen but rendered, so the stylesheets apply. Black ink: icons take the colour of the text around them.
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;color:#000;'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    const drawn = entries.filter(entry => !entry.svg)
    flushSync(() => root.render(<>{drawn.map(entry => <div key={entry.id} data-icon={entry.id}>{entry.preview()}</div>)}</>))
    const rendered = new Map([...host.querySelectorAll<HTMLElement>('[data-icon]')].map(node => [node.dataset.icon!, node.querySelector('svg')]))
    for (const entry of entries) {
      const svg = entry.svg ?? (rendered.get(entry.id) ? standalone(rendered.get(entry.id)!) : null)
      if (svg === null) throw new Error(`${entry.name} could not be drawn.`)
      files[`${entry.id}.svg`] = svg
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

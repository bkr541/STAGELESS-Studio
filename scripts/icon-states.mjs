/**
 * Measures how an icon looks in each state of the control that holds it: the app's own stylesheets are loaded into a
 * headless browser, the control is drawn with its real class names, and hover, press, disabled, selected and so on are
 * forced one at a time. A state is kept only where the icon itself changes (ink, accent, opacity or filter).
 */
/* global document, getComputedStyle -- the functions passed to page.evaluate run in the browser. */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const GLOBAL_ENTRY = 'main.tsx'

function stylesheets(src) {
  const all = []
  const walk = directory => {
    for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, item.name)
      if (item.isDirectory()) walk(full)
      else if (full.endsWith('.css') && !full.includes(`${path.sep}admin${path.sep}design${path.sep}`)) all.push(full)
    }
  }
  walk(src)
  // Component stylesheets load with their components; the ones main.tsx lists come after, in its order.
  const global = [...fs.readFileSync(path.join(src, GLOBAL_ENTRY), 'utf8').matchAll(/^import '\.\/(.+\.css)'/gm)].map(match => path.join(src, match[1]))
  return [...all.filter(file => !global.includes(file)).sort(), ...global]
}

/** State classes and attributes the stylesheets define for a class: `.btn--active`, `.btn.is-on`, `.btn[aria-pressed]`. */
const NAMES = { active: 'Active', on: 'On', selected: 'Selected', open: 'Open', playing: 'Playing', recording: 'Recording', lit: 'Lit', primary: 'Primary', danger: 'Danger', pressed: 'Pressed', expanded: 'Expanded', checked: 'Checked', current: 'Active' }
function modifiers(css, classes) {
  const found = new Map()
  const words = 'active|on|selected|open|playing|recording|lit|primary|danger'
  for (const name of classes) {
    const escaped = name.replace(/[-]/g, '\\-')
    for (const [, word] of css.matchAll(new RegExp(`\\.${escaped}--(${words})(?![\\w-])`, 'g'))) found.set(`class:${name}--${word}`, NAMES[word])
    for (const [, prefix, word] of css.matchAll(new RegExp(`\\.${escaped}\\.(is-)?(${words})(?![\\w-])`, 'g'))) found.set(`class:${prefix ?? ''}${word}`, NAMES[word])
    for (const [, word] of css.matchAll(new RegExp(`\\.${escaped}\\[aria-(pressed|selected|expanded|checked|current)`, 'g'))) found.set(`aria:${word}`, NAMES[word])
  }
  return found
}

const PROBE = fixed => `<svg class="app-icon" data-probe viewBox="0 0 32 32" width="16" height="16" fill="none" stroke="currentColor"${fixed ? ` color="${fixed}"` : ''}><path d="M4 4h8"/><path class="app-icon__signal a" d="M4 8h8"/></svg>`
const inRoot = inner => `<div class="az-root az-shell fw-app-shell" data-workspace-layout="floating">${inner}</div>`
const inHeader = inner => `<div class="vz-header"><div class="vz-header-group">${inner}</div></div>`

function markup(host) {
  const icon = host.type === 'nav' ? '<svg class="nav-medallion" data-probe viewBox="0 0 32 32" width="27" height="27"><path class="a" d="M4 8h8"/><path d="M4 4h8"/></svg>'
    : host.type === 'toggle' ? `<span class="dv-icon-morph-toggle__icon${host.on ? ' is-on' : ''}" data-probe></span>`
      : PROBE(host.fixed)
  if (host.type === 'nav') return inRoot(`<aside class="az-sidebar az-sidebar--floating az-sidebar--notched"><nav class="az-nav"><button type="button" class="az-nav-item" data-control>${icon}</button></nav></aside>`)
  if (host.type === 'toggle') return inRoot(`<button type="button" class="dv-icon-morph-toggle" data-control>${icon}</button>`)
  const inside = host.type === 'chip' ? `<span class="dv-icon-chip__icon">${icon}</span>` : icon
  const button = `<button type="button" class="${host.classes.join(' ')}" data-control>${inside}</button>`
  return inRoot(host.header ? inHeader(button) : button)
}

const measure = index => {
  const probe = document.querySelector(`[data-host="${index}"] [data-probe]`)
  let opacity = 1
  const filters = []
  for (let node = probe; node && !node.hasAttribute('data-host'); node = node.parentElement) {
    const style = getComputedStyle(node)
    opacity *= Number(style.opacity)
    if (style.filter !== 'none') filters.push(style.filter)
  }
  const signal = probe.querySelector('.a')
  return { color: getComputedStyle(probe).color, accent: signal ? getComputedStyle(signal).stroke : null, opacity: Math.round(opacity * 100) / 100, filter: filters.join(' ') }
}

/** For each host, the look at rest and every state that changes it. */
export async function measureStates(src, hosts) {
  const css = stylesheets(src).map(file => fs.readFileSync(file, 'utf8').replace(/@import[^;]+;/g, '')).join('\n')
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.route('**/*', route => route.abort())
    await page.setContent('<!doctype html><html><head></head><body></body></html>')
    await page.addStyleTag({ content: css })
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' })
    await page.evaluate(list => { document.body.innerHTML = list.map((html, index) => `<div data-host="${index}">${html}</div>`).join('') }, hosts.map(markup))
    const session = await page.context().newCDPSession(page)
    await session.send('DOM.enable')
    await session.send('CSS.enable')
    const { root } = await session.send('DOM.getDocument', { depth: -1 })
    const results = []
    for (const [index, host] of hosts.entries()) {
      const rest = await page.evaluate(measure, index)
      const same = look => look.color === rest.color && look.accent === rest.accent && look.opacity === rest.opacity && look.filter === rest.filter
      const states = []
      const keep = (name, look) => { if (!same(look)) states.push({ name, ...look }) }
      const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-host="${index}"] [data-control]` })
      const forced = async (name, classes) => {
        await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: classes })
        keep(name, await page.evaluate(measure, index))
        await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
      }
      await forced('Hover', ['hover'])
      await forced('Pressed', ['hover', 'active'])
      const changes = host.type === 'nav' ? new Map([['class:az-nav-item--active', 'Active']]) : host.type === 'toggle' ? new Map() : modifiers(css, host.classes.filter(name => !/--(primary|danger)$/.test(name)))
      if (host.type !== 'nav' || host.canDisable) changes.set('attribute:disabled', 'Disabled')
      for (const [change, name] of changes) {
        const [kind, value] = change.split(':')
        await page.evaluate(([i, k, v]) => {
          const control = document.querySelector(`[data-host="${i}"] [data-control]`)
          if (k === 'class') control.classList.add(v)
          else control.setAttribute(k === 'aria' ? `aria-${v}` : v, k === 'aria' ? (v === 'current' ? 'page' : 'true') : '')
        }, [index, kind, value])
        keep(name, await page.evaluate(measure, index))
        await page.evaluate(([i, k, v]) => {
          const control = document.querySelector(`[data-host="${i}"] [data-control]`)
          if (k === 'class') control.classList.remove(v)
          else control.removeAttribute(k === 'aria' ? `aria-${v}` : v)
        }, [index, kind, value])
      }
      // Pressing usually looks like hovering; list it only when it differs.
      const hover = states.find(state => state.name === 'Hover')
      const look = state => JSON.stringify([state.color, state.accent, state.opacity, state.filter])
      results.push({ rest, states: states.filter(state => state.name !== 'Pressed' || !hover || look(state) !== look(hover)) })
    }
    return results
  } finally {
    await browser.close()
  }
}

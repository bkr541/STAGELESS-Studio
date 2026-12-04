import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Every engine's Scenes tab has the same side spacing: the rail body's own inset and nothing more. */

const files = (dir: string, extension: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? files(join(dir, entry.name), extension) : entry.name.endsWith(extension) && !entry.name.includes('.test.') ? [join(dir, entry.name)] : [])

const rules = files('src', '.css').flatMap(file => [...readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(match => ({ file, selector: match[1]!.trim().replace(/\s+/g, ' '), body: match[2]! })))

describe('Scenes tab spacing', () => {
  it('is set once, by the shared rail rule', () => {
    expect(rules.filter(rule => rule.selector === '.vz-panel-body > .rv-engine-panel-list[data-preset-scope]' && /(^|;)\s*padding:\s*0\s*(;|$)/.test(rule.body))).toHaveLength(1)
    const padded = rules.filter(rule => /\.rv-presets-panel(?![\w-])|\[data-preset-scope|rv-engine-panel-list--/.test(rule.selector)
      && /(^|;)\s*(padding|margin)(-left|-right|-inline)?[\w-]*:(?!\s*0\s*(;|$))/.test(rule.body.replace(/(padding|margin)-(top|bottom)[^;]*;?/g, '')))
    expect(padded.map(rule => `${rule.file} ${rule.selector}`)).toEqual([])
  })

  it('applies to every engine’s Scenes tab, with no per-engine class or inline padding', () => {
    const roots = files('src/components', '.tsx').filter(file => !file.includes('layoutLab'))
      .flatMap(file => readFileSync(file, 'utf8').split('\n').filter(line => /<(section|div)\b.*data-preset-scope=/.test(line) && !line.includes('dv-library-view-toggle')).map(line => ({ file, line })))
    expect(roots.length).toBeGreaterThanOrEqual(5) // Cinema, Sound Drawing, Headliner, Performance Manager and the shared panel
    for (const { file, line } of roots) {
      const className = /className="([^"]*)"/.exec(line)?.[1]
      expect(['rv-presets-panel', 'rv-engine-panel-list'], file).toContain(className)
      expect(line, file).not.toContain('style=')
    }
  })
})

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Notice cards belong in the Notifications panel. Screens use DrawerNotice, PostedNotice or notify(), never the card itself.
const ALLOWED = [
  'components/vyzualz/react/controls/NoticeCard.tsx',
  'components/vyzualz/shared/DrawerNotice.tsx',
  'components/vyzualz/shared/NotificationDrawer.tsx',
  'components/vyzualz/shared/PostedNotice.tsx',
]
const SOURCE = join(process.cwd(), 'src')

function sources(directory: string): string[] {
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return name === '__tests__' || name === 'layoutLab' ? [] : sources(path)
    return path.endsWith('.tsx') && !path.includes('.test.') ? [path] : []
  })
}

describe('notice card placement', () => {
  it('draws no notice card outside the Notifications panel', () => {
    const offenders = sources(SOURCE)
      .filter(path => /<NoticeCard\b/.test(readFileSync(path, 'utf8')))
      .map(path => relative(SOURCE, path))
      .filter(path => !ALLOWED.includes(path))
    expect(offenders).toEqual([])
  })
})

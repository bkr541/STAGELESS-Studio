import { describe, expect, it } from 'vitest'
import { describeCinema2MediaFailureDetails } from '../cinema2/runtime/Cinema2Runtime'
import { cinemaMediaFailuresFromDetails } from '../../../stores/cinemaMediaFailureStore'
import type { UploadedMedia } from '../../../stores/mediaStore'
import { buildMediaSearchEntries } from './mediaSearchEntries'
import { helpDetailSections } from './helpDetailSections'
import { searchHelpEntries } from './searchHelpEntries'

const media = (id: string, name: string, extra: Partial<UploadedMedia> = {}) =>
  ({ id, name, type: 'image', url: '', thumbnailUrl: null, meta: 'PNG · 1920×1080', favorite: false, mediaRole: 'background_image', tags: [], collectionIds: [], metadata: {}, ...extra }) as unknown as UploadedMedia

const groups = describeCinema2MediaFailureDetails([
  { label: 'Core Media', status: 'error', error: 'Request failed (404): the media link has expired', source: { id: 'm-1', label: 'DVYDRM Underpass Graffiti', kind: 'image' } },
] as never[], 'cinema2.spectrum')

describe('media entries in the header search', () => {
  it('reads the engine failure details back into one record per failed slot', () => {
    expect(cinemaMediaFailuresFromDetails(groups)).toEqual([{
      mediaId: 'm-1', mediaName: 'DVYDRM Underpass Graffiti', slot: 'Core Media', showing: 'Nothing: the media did not load',
      error: 'Request failed (404): the media link has expired', sceneId: 'cinema2.spectrum',
    }])
    expect(cinemaMediaFailuresFromDetails(null)).toEqual([])
  })

  it('finds the media by some of the words in its name and shows where it failed', () => {
    const entries = buildMediaSearchEntries([media('m-1', 'DVYDRM Underpass Graffiti'), media('m-2', 'Night Drive')], cinemaMediaFailuresFromDetails(groups))
    const found = searchHelpEntries('dvydrm graffiti', entries)
    expect(found.map(entry => entry.title)).toEqual(['DVYDRM Underpass Graffiti'])
    expect(found[0]!.summary).toContain('Failed in Cinema')
    const sections = helpDetailSections(found[0]!)
    expect(sections[0]!.label).toBe('Where it failed')
    expect(sections[0]!.tone).toBe('warning')
    expect(JSON.stringify(sections[0]!.content)).toContain('Slot: Core Media')
    expect(JSON.stringify(sections[0]!.content)).toContain('scene cinema2.spectrum')
    expect(JSON.stringify(sections[0]!.content)).toContain('the media link has expired')
  })

  it('says a healthy library item has no Cinema problem, and lists failed media that is not in the library', () => {
    const [healthy] = buildMediaSearchEntries([media('m-2', 'Night Drive')], [])
    expect(healthy!.summary).toBe('Image in your media library.')
    expect(JSON.stringify(helpDetailSections(healthy!))).toContain('Cinema reports no problem with it.')
    const orphan = buildMediaSearchEntries([], cinemaMediaFailuresFromDetails(groups))
    expect(orphan.map(entry => entry.title)).toEqual(['DVYDRM Underpass Graffiti'])
    expect(JSON.stringify(helpDetailSections(orphan[0]!))).toContain('not in the loaded library')
  })
})

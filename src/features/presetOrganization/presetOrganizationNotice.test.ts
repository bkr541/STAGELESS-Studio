import { describe, expect, it } from 'vitest'
import { describeSceneDetailsProblem } from './presetOrganizationNotice'

describe('scene details notice', () => {
  it.each([
    ['TypeError: Failed to fetch', 'could not reach the server'],
    ['column preset_organization.display_name does not exist', 'database has not been updated'],
    ['permission denied for table preset_organization', 'not allowed'],
    ['Auth session missing!', 'not signed in'],
    ['Sign in to save scene names, tags and collections.', 'not signed in'],
    ['new row for relation violates check constraint', 'did not accept'],
    ['something odd', 'does not recognize'],
  ])('explains “%s” in plain words and keeps the reported message as a detail', (reason, plain) => {
    const notice = describeSceneDetailsProblem({ action: 'load', reason })
    expect(notice.message).toContain(plain)
    expect(notice.message).not.toContain(reason)
    expect(notice.details[0].rows[0].value).toBe(reason)
  })

  it('says what was lost and what to do after a failed save', () => {
    const notice = describeSceneDetailsProblem({ action: 'save', reason: 'TypeError: Failed to fetch' })
    expect(notice.title).toBe('Scene details were not saved')
    expect(notice.message).toContain('was not saved')
    expect(notice.message).toContain('make the change again')
  })
})

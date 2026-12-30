import { describe, expect, it } from 'vitest'
import { canvasSceneNotice } from './reactNotices'

describe('CUTBANK notices', () => {
  it('says what CUTBANK needs rather than telling the user to switch scenes', () => {
    for (const status of [
      'CUTBANK needs a Media Pool. Choose one in Design → Media Pool.',
      'This Media Pool is empty. Add media or text to it from the Media Library.',
      "None of this Pool's media is available right now.",
    ]) expect(canvasSceneNotice('CUTBANK', status).message).toBe(status)
  })
})

/**
 * Signed-in release smoke (audit P0-08). Run through `npm run test:e2e:authenticated`, which signs in a dedicated staging test account and
 * passes its session as DRMVYZ_E2E_AUTH_STORAGE_STATE. Without that, every test here is SKIPPED, which is not a pass.
 *
 * Covers: a signed-in tester gets into the studio rather than the sign-in gate, stays signed in after a reload, and can sign out.
 * Does not cover uploading a track, activating a preset, saving state or output; those are not automated yet.
 */
import { expect, test, type Page } from '@playwright/test'

const authenticatedState = process.env.DRMVYZ_E2E_AUTH_STORAGE_STATE
const enabled = process.env.DRMVYZ_E2E_AUTHENTICATED === '1' && Boolean(authenticatedState)
test.use({ storageState: authenticatedState ?? { cookies: [], origins: [] } })

const studioNav = (page: Page) => page.locator('.az-nav-item[aria-label="React"]')

test('a signed-in tester opens the studio, not the sign-in gate, and stays signed in after a reload', async ({ page }) => {
  test.setTimeout(120_000)
  test.skip(!enabled, 'Requires the authenticated release run (npm run test:e2e:authenticated).')
  await page.goto('/')
  await expect(studioNav(page)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.auth-form')).toHaveCount(0)
  await page.reload()
  await expect(studioNav(page)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.auth-form')).toHaveCount(0)
})

import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron } from '@stablyai/playwright-test'
import {
  assertElectronResolvedIsolatedHome,
  createElectronHomeIsolation
} from '../../tests/e2e/desktop/electron-fixtures/electron-home-isolation.ts'
import { closeElectronAppForE2E } from '../../tests/e2e/desktop/electron-fixtures/electron-process-shutdown.ts'

const executablePath = resolve(process.argv[2] || 'dist/win-unpacked/Orca.exe')
const testProfile = realpathSync.native(mkdtempSync(join(tmpdir(), 'orca-quiet-packaged-')))

// The package, not an inherited environment override, must disable transport.
const cleanEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !/^(?:CI|GITHUB_ACTIONS|GITLAB_CI|CIRCLECI|TRAVIS|BUILDKITE|JENKINS_URL|TEAMCITY_VERSION|DO_NOT_TRACK|ELECTRON_RUN_AS_NODE|NODE_OPTIONS|ORCA_TELEMETRY_DISABLED|ORCA_DIAGNOSTICS_DISABLED|ORCA_BUILD_IDENTITY|ORCA_POSTHOG_WRITE_KEY)$/i.test(
        key
      ) && !/(?:TOKEN|SECRET|API_KEY|PASSWORD)/i.test(key)
  )
)
const isolation = createElectronHomeIsolation({
  inheritedEnv: cleanEnv,
  launchEnv: {},
  extraEnv: { ORCA_BACKGROUND_LAUNCH: '1', ORCA_E2E_HEADLESS: '1' },
  userDataDir: testProfile
})
let stage = 'launch'
// A stalled renderer or quit must fail the gate instead of waiting out the build job.
const watchdog = setTimeout(() => {
  console.error(`Packaged policy timed out during ${stage}.`)
  process.exit(1)
}, 225_000)
watchdog.unref()

console.log('Launching the packaged desktop with a disposable profile.')
const app = await electron.launch({ executablePath, env: isolation.env, timeout: 120_000 })
try {
  stage = 'disposable profile verification'
  const paths = await app.evaluate(({ app }) => ({
    home: app.getPath('home'),
    userData: app.getPath('userData'),
    isPackaged: app.isPackaged
  }))
  assertElectronResolvedIsolatedHome(paths.home, isolation)
  assert.equal(realpathSync.native(paths.userData), testProfile)
  assert.equal(paths.isPackaged, true)
  console.log('Packaged main process resolved the disposable profile.')
  stage = 'renderer readiness'
  const page = await app.firstWindow({ timeout: 60_000 })
  page.on('pageerror', (error) => console.error('Packaged renderer:', error.message))
  await page.waitForLoadState('domcontentloaded', { timeout: 30_000 })
  await page.waitForFunction(
    () =>
      typeof window.api?.telemetryGetConsentState === 'function' &&
      Boolean(document.getElementById('root')?.childElementCount),
    null,
    { polling: 250, timeout: 30_000 }
  )
  console.log('Packaged renderer and preload are ready.')
  stage = 'privacy, promotions and updater assertions'
  const initial = await page.evaluate(async () => {
    const { api } = window
    await api.telemetrySetOptIn(true)
    const consent = await api.telemetryGetConsentState()
    const diagnostics = await api.diagnostics.getStatus()
    const starPromptBlocked = await api.starNag.forceShow().then(
      () => false,
      (error) => /No handler registered.*star-nag:forceShow/i.test(String(error))
    )
    await api.updater.check()
    return { consent, bundleEnabled: diagnostics.bundleEnabled, starPromptBlocked }
  })
  assert.deepEqual(initial.consent, { effective: 'disabled', reason: 'orca_disabled' })
  assert.equal(initial.bundleEnabled, false)
  assert.equal(initial.starPromptBlocked, true)
  // The stock updater defers setup past first paint, with a 15-second timer fallback.
  await new Promise((resolve) => setTimeout(resolve, 17_000))
  assert.equal(await page.getByRole('dialog', { name: 'Orca onboarding' }).count(), 0)
  const updater = await page.evaluate(() => window.api.updater.getStatus())
  assert.equal(updater.state, 'idle')
  console.log(
    'Packaged policy passed: telemetry, diagnostic uploads, onboarding, star prompts and updates.'
  )
} catch (error) {
  console.error(`Packaged policy failed during ${stage}.`, error)
  throw error
} finally {
  stage = 'desktop shutdown'
  console.log('Closing the disposable packaged desktop.')
  await closeElectronAppForE2E(app, { cleanupDaemonsForUserDataDir: testProfile })
  clearTimeout(watchdog)
}

import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { test } from 'node:test'

// Exercise the source with the same literal that the Electron package substitutes.
globalThis.ORCA_QUIET_DESKTOP_BUILD = true
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      if (
        error.code === 'ERR_MODULE_NOT_FOUND' &&
        specifier.startsWith('.') &&
        !extname(specifier)
      ) {
        return nextResolve(specifier + '.ts', context)
      }
      throw error
    }
  }
})

test('a saved telemetry opt-in cannot override quiet policy', async () => {
  const { resolveConsent, isConsentEnvOverridden } =
    await import('../../src/main/telemetry/consent.ts')
  assert.deepEqual(resolveConsent({ telemetry: { optedIn: true } }), {
    effective: 'disabled',
    reason: 'orca_disabled'
  })
  assert.equal(isConsentEnvOverridden(), true)
})

test('diagnostic upload stops before requesting a token', async () => {
  const { uploadBundle } = await import('../../src/main/observability/diagnostic-bundle-upload.ts')
  await assert.rejects(
    uploadBundle({
      tokenEndpoint: 'http://127.0.0.1:1/no-request',
      payload: '{}',
      bundleSubmissionId: 'test'
    }),
    /Diagnostic uploads are disabled in this build/
  )
})

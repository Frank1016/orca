// Distribution policy, not a preference that a saved profile can re-enable.
// Electron's build config sets the flag in both processes; unbundled tools retain upstream behavior.
declare const ORCA_QUIET_DESKTOP_BUILD: boolean
// oxlint-disable-next-line unicorn/no-typeof-undefined -- unbundled runtimes have no such global.
const quiet = typeof ORCA_QUIET_DESKTOP_BUILD !== 'undefined' && ORCA_QUIET_DESKTOP_BUILD

export const quietDesktopPolicy = Object.freeze({
  telemetry: !quiet,
  diagnosticUploads: !quiet,
  promotions: !quiet,
  appUpdates: !quiet
})

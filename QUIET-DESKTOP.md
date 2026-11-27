# Quiet desktop build

This branch pins a local policy in the desktop build:

- No Orca usage-analytics transport, even if a previously opted-in profile is opened.
- No feedback, crash-report, or diagnostic bundle uploads from the app. This
  does not remove existing on-disk logs or disable Windows crash handling.
- No automatic onboarding tours, startup feature promotions, or GitHub star
  prompts. Operational warnings and permission confirmations still work.
- No in-app check, download, or installation of Orca updates. Install a new
  build yourself when needed; track upstream security fixes.

This is not an offline sandbox or an outbound firewall. A cloud coding agent
such as Codex still sends context required for the task to its configured
provider. Do not enable Orca Cloud, sharing, or third-party integrations for a
local-only workflow. With Pi pointed to a loopback llama.cpp endpoint and
`PI_OFFLINE=1`, `PI_TELEMETRY=0`, the Qwen path does not need a cloud model or
a real API key.

Run the focused tests on Node 24 with:

```sh
node --test config/scripts/test-quiet-desktop-policy.mjs
```

Publish only source and test files. Do not commit models, Orca profiles, Pi or
Codex credentials, local logs, or chat records. Preserve the upstream MIT
license and copyright notice.

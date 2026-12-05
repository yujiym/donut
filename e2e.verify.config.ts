import { web } from '@e2e-dev/web';
// The verify-donut skill's config (.agents/skills/verify-donut): it sits at the root because e2e resolves tests and --output from the config's folder.
import type { E2EConfig } from 'e2e';

// Verification runs drive a server that `donut-verify up` started on its own port. No `command`: e2e starts nothing,
// reuses nothing, and so can never land on another checkout's `pnpm dev` on :5173.
const port = process.env.DONUT_VERIFY_PORT;
if (!port) throw new Error('DONUT_VERIFY_PORT is unset: run journeys through scripts/donut-verify run');

const app = {
  url: `http://localhost:${port}`,
  // The widget journey's host page and the app are both on loopback: without this, Chrome blocks w.js.
  permissions: { 'local-network-access': 'grant' },
} as const;

export default {
  tests: '.agents/skills/verify-donut/journeys/**/*.e2e.ts',
  assertionTimeout: 30_000,
  workers: 1,
  targets: [
    { name: 'desktop', engine: web(), app },
    { name: 'phone', engine: web({ viewport: { width: 390, height: 844 } }), app },
  ],
} satisfies E2EConfig;

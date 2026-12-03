import { web } from '@e2e-dev/web';
import type { E2EConfig } from 'e2e';

// Tests use exact locators and assertions only, so no agent or model is configured.
const app = {
  url: 'http://localhost:5173',
  // The command gets only PATH, HOME and temp vars unless inherited. Without PNPM_HOME, pnpm looks for another store than
  // the one node_modules was installed from (setup-pnpm in CI puts it under PNPM_HOME) and aborts trying to reinstall.
  command: {
    executable: 'pnpm',
    args: ['dev'],
    inheritEnv: ['PNPM_HOME'],
    reuseExisting: true,
    log: '.e2e/logs/app.log',
    startupTimeout: 120_000,
  },
  // The widget test's host page and the app are both on loopback: without this, Chrome blocks w.js.
  permissions: { 'local-network-access': 'grant' },
} as const;

export default {
  tests: 'e2e/**/*.e2e.ts',
  assertionTimeout: 30_000,
  targets: [
    { name: 'desktop', engine: web(), app },
    { name: 'phone', engine: web({ viewport: { width: 390, height: 844 } }), app },
  ],
} satisfies E2EConfig;

import { web } from '@e2e-dev/web';
import type { E2EConfig } from 'e2e';

// Tests use exact locators and assertions only, so no agent or model is configured.
const app = {
  url: 'http://localhost:5173',
  command: { executable: 'pnpm', args: ['dev'], reuseExisting: true, log: '.e2e/logs/app.log', startupTimeout: 120_000 },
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

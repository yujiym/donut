import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };
import { siteFor } from './sites.ts';

// Stateless: no database. Profiles travel in links, tip messages on chain.
export default defineConfig((ctx) => {
  const site = siteFor(ctx.mode);
  return {
    worker: {
      name: site.name,
      compatibilityDate: '2026-11-01',
      compatibilityFlags: ['nodejs_compat'],
      entrypoint,
      domains: [site.domain],
      assets: {
        notFoundHandling: 'single-page-application',
        runWorkerFirst: ['/api/*', '/badge.svg'],
      },
      env: {
        ASSETS: bindings.assets(),
        ZERC20_NETWORK_URL: bindings.text(site.network),
      },
    },
  };
});

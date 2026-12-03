import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };

const NETWORKS = {
  testnet: 'https://testnet-v2.zerc20.io/network.json',
  mainnet: 'https://v2.zerc20.io/network.json',
} as const;

// Stateless: no database. Profiles travel in links, tip messages on chain.
// Two Workers, one per zERC20 network, so a testnet link never opens on the mainnet site:
// - `--mode mainnet`: `donut` on donut.0x7.sh
// - any other mode: `donut-test` on donut-test.0x7.sh (testnet)
const SITES = {
  mainnet: { name: 'donut', domain: 'donut.0x7.sh', network: NETWORKS.mainnet },
  testnet: { name: 'donut-test', domain: 'donut-test.0x7.sh', network: NETWORKS.testnet },
} as const;

export default defineConfig((ctx) => {
  const site = ctx.mode === 'mainnet' ? SITES.mainnet : SITES.testnet;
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

import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' };

const NETWORKS = {
  testnet: 'https://testnet-v2.zerc20.io/network.json',
  mainnet: 'https://v2.zerc20.io/network.json',
} as const;

// Stateless: no database. Profiles travel in links, tip messages on chain.
// `cf build --mode mainnet` / `cf deploy --mode mainnet` switches the zERC20 network; every other mode stays on testnet.
export default defineConfig((ctx) => ({
  worker: {
    name: 'donut',
    compatibilityDate: '2026-11-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint,
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/badge.svg'],
    },
    env: {
      ASSETS: bindings.assets(),
      ZERC20_NETWORK_URL: bindings.text(ctx.mode === 'mainnet' ? NETWORKS.mainnet : NETWORKS.testnet),
    },
  },
}));

const NETWORKS = {
  testnet: 'https://testnet-v2.zerc20.io/network.json',
  mainnet: 'https://v2.zerc20.io/network.json',
} as const;

// Two Workers, one per zERC20 network, so a testnet link never opens on the mainnet site:
// - `--mode mainnet`: `donut` on donut.0x7.sh
// - any other mode: `donut-test` on donut-test.0x7.sh (testnet)
const SITES = {
  mainnet: { name: 'donut', domain: 'donut.0x7.sh', network: NETWORKS.mainnet },
  testnet: { name: 'donut-test', domain: 'donut-test.0x7.sh', network: NETWORKS.testnet },
} as const;

/** The site a build mode deploys to. Read by the Worker config and by the page's social meta tags. */
export const siteFor = (mode: string | undefined) => (mode === 'mainnet' ? SITES.mainnet : SITES.testnet);

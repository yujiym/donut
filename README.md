# donut

Private tipping links and widgets on [zERC20](https://zerc20.io). Each tip lands at a fresh address only the creator can spend, so nobody can add up what a creator receives. Non-custodial and stateless: the server stores nothing. A creator's page is a link they sign (`/p#<token>`), and tip messages travel on chain, encrypted to the creator.

- Link: `https://<host>/p#<token>` (made on the top page; the fragment never reaches the server)
- Widget (Web Components; payment runs in an isolated iframe):
  ```html
  <script src="https://<host>/w.js" async></script>
  <donut-button profile="<token>" label="Buy me a coffee" icon="coffee" color="#ff813f" size="lg"></donut-button>
  <donut-widget profile="<token>" color="#0ea5e9"></donut-widget>
  ```
  Make one on the top page; `https://<host>/#<token>` opens an existing link to edit or restyle it. Attributes, CSS variables and parts: [docs/design.md](docs/design.md#widget-wjs-web-components-combined-with-an-iframe).
- README badge: `[![Tip privately](https://<host>/badge.svg?text=You)](https://<host>/p#<token>)`

Design: [docs/design.md](docs/design.md).

## Develop

Uses the [`cf`](https://developers.cloudflare.com/cf/) CLI and `cloudflare.config.ts`.

```sh
pnpm install
pnpm dev                     # cf dev → http://localhost:5173 (zERC20 testnet)
node scripts/smoke-api.ts    # server check against the dev server (also prints a signed test token)
pnpm test && pnpm typecheck  # typecheck runs `cf workers types` first
```

Deploy (WalletConnect uses donut's Reown Cloud project, which allows only donut's domains and localhost; set `VITE_WC_PROJECT_ID` for another):

```sh
pnpm deploy                  # testnet: Worker donut-test on donut-test.0x7.sh
pnpm deploy:mainnet          # mainnet: Worker donut on donut.0x7.sh
```

CI deploys testnet on every push to `main` once checks and e2e pass (secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the `testnet` environment). Mainnet is deployed by hand.

Stack: Vite + React, Hono on Cloudflare Workers (no database), `@zerc20/wallet-sdk`, viem.

## License

AGPL-3.0-only (the zERC20 wallet SDK is AGPL-3.0).

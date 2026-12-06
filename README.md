[![donut: private tips, one link away](public/og.png)](https://donut.0x7.sh)

# 🍩 donut

donut is like Buy Me a Coffee, but supporters pay privately with [zERC20](https://zerc20.io). Share a link, or add the widget to your site.

[<img src="https://donut.0x7.sh/button.svg" alt="Buy me a donut!" height="36">](https://donut.0x7.sh/p#AQ8cTjwxYj8S2PDBe3XlPBhrmR_zOwUBAYVCAbHJAgGJAQGJAQIsG65S7QXVBqeAJlYFcZHyCt_sXiZURJXE4Lm_2dQZAQRZdWppPUJ1aWxkaW5nIGRvbnV0IOKAlCBwcml2YXRlIHRpcHMgb24gekVSQzIwLiBCdXkgbWUg8J-NqSAmIOKYlSERZXVjLmxpL3l1aml5bS5ldGiSK7DR62w8dEmdRHyBl1BCkTKNC7JrVCpRIZ-FjtU0_8PWoHcBEcEggigXbZvDjYBPqCgf-TFuMRCipfFAicAT)

Each tip lands at a fresh address only the creator can spend, so nobody can add up what a creator receives. donut never holds funds, and its server stores nothing. A creator's page is a link they sign (`/p#<token>`), and tip messages travel on chain, encrypted to the creator.

A creator gets the following.

- **Link.** `https://<host>/p#<token>`. The top page makes it, and the fragment never reaches the server.
- **Widget.** Web Components, with the payment in an isolated iframe:
  ```html
  <script src="https://<host>/w.js" async></script>
  <donut-button profile="<token>" label="Buy me a coffee" icon="coffee" color="#ff813f" size="lg"></donut-button>
  <donut-widget profile="<token>" color="#0ea5e9"></donut-widget>
  ```
  Make one on the top page. `https://<host>/#<token>` opens an existing link to edit or restyle it. The [widget section of the design doc](docs/design.md#widget-wjs-web-components-combined-with-an-iframe) lists the attributes, CSS variables, and parts.
- **README badge.** `[![Tip privately](https://<host>/badge.svg?text=You)](https://<host>/p#<token>)`. `label` sets the left side and defaults to `donut`.
- **README button.** The default `<donut-button>` as an image: `[<img src="https://<host>/button.svg" alt="Buy me a donut!" height="36">](https://<host>/p#<token>)`
- **Dashboard.** At `/dashboard`, a creator opens their account with a browser wallet or a passkey to see balances, tips, and messages, and to withdraw.

[docs/design.md](docs/design.md) explains the design.

## Develop

The project uses the [`cf`](https://developers.cloudflare.com/cf/) CLI, configured by `cloudflare.config.ts`.

```sh
pnpm install
pnpm dev                     # runs cf dev on http://localhost:5173 (zERC20 testnet)
node scripts/smoke-api.ts    # server check against the dev server (also prints a signed test token)
pnpm test && pnpm typecheck  # typecheck runs `cf workers types` first
pnpm e2e                     # browser tests (desktop and phone); starts or reuses `pnpm dev`
pnpm verify:tip-send         # model-checks the tip send flow (formal/tipSend.qnt): no double payment (needs Java)
pnpm build && pnpm build:mainnet
```

WalletConnect uses donut's Reown Cloud project, which allows only donut's domains and localhost. To deploy on another domain, set `VITE_WC_PROJECT_ID` to your own project ID. Deploy with these commands:

```sh
pnpm deploy                  # testnet: Worker donut-test on donut-test.0x7.sh
DONUT_DEPLOY_MAINNET=yes pnpm deploy:mainnet   # mainnet: Worker donut on donut.0x7.sh
```

CI deploys testnet on every push to `main` once the checks and e2e pass. It reads the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the `testnet` environment. Mainnet is deployed by hand.

The stack is Vite and Preact (wagmi and TanStack Query run on `preact/compat`), Tailwind CSS, Hono on Cloudflare Workers (no database), `@zerc20/wallet-sdk`, and viem.

## License

AGPL-3.0-only, because the zERC20 wallet SDK is AGPL-3.0.

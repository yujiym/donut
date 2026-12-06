# AGENTS.md

donut takes private tips on zERC20: a Preact SPA (`src/client`) and a stateless Hono Worker (`src/worker`) on Cloudflare. [README.md](README.md) says what it does; [docs/design.md](docs/design.md) says why: the privacy promises, the link token, and what is planned.

```sh
pnpm test && pnpm typecheck   # also runs the repo policy checks and the tip-model sync check
pnpm verify:tip-send          # Quint model check of the tip send flow (needs Java)
pnpm e2e                      # browser tests; reuses whatever already answers on :5173
verify/donut-verify           # a private dev server on its own port, plus journeys with screenshots
```

Work on testnet. Mainnet is deployed by hand, and only when the user asks.

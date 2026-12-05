# AGENTS.md

donut takes private tips on zERC20. It is a Preact SPA and a Hono Worker on Cloudflare, with no database. [README.md](README.md) says what it does, and [docs/design.md](docs/design.md) says why it works this way.

## Where things live

- `src/client/` holds the SPA, which serves `/`, `/p`, `/embed`, and `/dashboard`.
- `src/worker/` holds the Worker, which serves `/api/config` and `/badge.svg`.
- `public/w.js` is the widget loader that third-party pages embed.
- `formal/` holds the Quint models.
- `e2e/` holds the browser tests.
- `.agents/skills/` holds the project skills for every agent. `.claude/skills` is a symlink to it, so Claude Code reads the same skills.

## Build, test, and run

```sh
pnpm install
pnpm dev                     # http://localhost:5173 on zERC20 testnet
pnpm test && pnpm typecheck
pnpm e2e                     # starts pnpm dev, or reuses one that is running
pnpm verify:tip-send         # checks in Quint that a tipper never pays a tip twice
pnpm build && pnpm build:mainnet
```

CI runs the typecheck, the tests, both builds, and e2e. Before you call a change done, run the checks that cover it.

## Rules

- Keep the Worker stateless and non-custodial. It has no database, stores no user data, and holds no key that can move funds.
- Develop and verify on testnet. Never run `pnpm deploy:mainnet` unless the user asks.
- To see a change work in the running app, use the `verify-donut` skill.
- If you change the tip send path (`sendTip` in `src/client/lib/zerc20.ts`, or `src/client/components/TipForm.tsx`), run the `verify-tip-send` skill before and after the change.
- Write code, docs, and commit messages in English.

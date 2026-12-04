# donut verification map

This directory is the maintained source for verifying donut's user-facing behavior. Read this index before driving the app, then use the matching feature file as the recipe. Every recipe runs through `.claude/skills/verify-donut/scripts/donut-verify` (written `$S` below) from the repo root.

## Baseline preconditions

- `$S up` has printed `ready: http://localhost:<port>` and `$S doctor` reports only `OK` lines.
- The instance is on zERC20 testnet. `/api/config` names `testnet-v2.zerc20.io`.
- There is no seed data, because donut stores nothing. A creator is a signed link. `signedToken('creator')` in `e2e/wallet.ts` makes one for `E2E creator`, accepting `84532:zUSDC`. Tips are priced in donuts: 1 donut is 2 USDC (`src/client/lib/donuts.ts`), so the default tip is `Tip 2 USDC`.
- The browser wallet is the EIP-6963 "E2E Wallet" from `installWallet(browser, role)`. It signs with the fixed test key for `role`, has 0 USDC, and refuses transactions. Passkey accounts need a WebAuthn authenticator with PRF, which the harness does not provide.
- Network access to zERC20 testnet and public Base Sepolia RPC. The `maker` and `dashboard` journeys fail without it.
- Never drive an instance this run did not start. In particular, never drive whatever answers on :5173.

## Driving conventions

- One journey file per feature: `journeys/<feature>.e2e.ts`. Each test title starts with its sub-feature ID, so `$S run <feature> -- --grep <id>` selects one.
- Prefer roles and accessible names (`getByRole('button', 'Tip 2 USDC')`, `getByLabel('Name')`) over CSS. The one CSS handle is the widget's `iframe[part="frame"]`, a documented part of `w.js`.
- Use exact copy as it appears in the UI. When copy changes, update the journey and this map together.
- Run the `desktop` target for flows that are the same at every size, and both targets for layout claims.

## Proof and skip reporting

- UI proof is the `app.screenshot` images taken before and after the key action, plus the passing assertions in `run.log`.
- HTTP proof is `$S smoke` output (`smoke.txt`, `badge.svg`, `badge.headers`).
- Prove a link with a second view: reopen the token from `location.hash` in a fresh `app.open`. Do not trust the screen that made it.
- Record the evidence directory and the sub-feature IDs you ran.
- Report an unreachable path with the command you tried and the unmet precondition, for example "no funded wallet: `tip-send` stopped at the balance check".
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior, then exactly four H2 sections in order: `Sub-features`, `How to get to it (user POV)`, `Driving it with donut-verify`, `Gotchas`. The driving section starts with `Preconditions:` and pairs each user action with the journey test or command and its observable result.

## Features

- [Maker](./maker.md) covers making, signing, and reopening a tip button or link on `/`, and the old `/widget#<token>` URL.
- [Tip page](./tip-page.md) covers `/p#<token>`: signature check, the no-wallet (WalletConnect) state, donut amounts, and tipping up to the balance check.
- [Widget](./widget.md) covers `w.js` on a third-party page: `<donut-button>` dialog and `<donut-widget>` inline form.
- [Dashboard](./dashboard.md) covers `/dashboard`: opening the account with a wallet or passkey, Received, Recent tips, Messages, Withdraw, the recovery-phrase backup, and the account menu.
- [Badge and config](./badge-and-config.md) covers the Worker's HTTP routes: `/badge.svg`, `/api/config`, and SPA routing.

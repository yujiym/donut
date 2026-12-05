---
name: verify-donut
description: Launch a private donut dev server (Vite + Cloudflare Worker, zERC20 testnet) and drive its web UI in a real Chromium with an EIP-6963 test wallet to prove a change works for users — the maker on /, the tip page /p#<token>, the w.js widget, the dashboard, and the badge/config HTTP routes. Use when asked to verify, demo, screenshot, or reproduce behavior in the running donut app rather than only run unit tests.
---

# Verify donut

donut is a stateless tipping site: a Worker (`src/worker/index.ts`) serves `/api/config` and `/badge.svg`, and a Preact SPA serves `/`, `/p`, `/embed`, `/dashboard`. Profiles live in signed links (`#<token>`), so there is no database and no seed data. The primary surface is the web UI. The secondary surfaces are the widget loader `public/w.js`, embedded on third-party pages, and the two HTTP routes.

Everything goes through one helper, run from the repo root:

```sh
S=.agents/skills/verify-donut/scripts/donut-verify
$S up [port]        # start a private dev server (default port 5181) and wait until it is usable
$S doctor           # read-only: is this instance ours, alive, on testnet, on this checkout?
$S run <journey...> [-- <e2e run flags>]   # drive journeys, save evidence
$S smoke            # HTTP-surface check (scripts/smoke-api.ts) plus a badge capture
$S down             # stop what `up` started; evidence stays
```

Journeys are `journeys/<name>.e2e.ts`: `maker`, `tip-page`, `widget`, `dashboard`. The feature map in `features/` says which journey covers which sub-feature. Read `features/README.md` before driving.

## Launch

```sh
$S up            # or: $S up 5190
```

- Runs `pnpm exec cf dev --port <port> --strictPort`, the repo's `pnpm dev` with a private port. `cf dev` delegates to Vite with the Cloudflare plugin, which runs the Worker in workerd. It installs `node_modules` first when it is missing.
- Ready means usable: `/api/config` returns the testnet `network.json` URL and `/` serves the SPA shell (`id="root"`). The helper prints `ready: http://localhost:<port>` only after both answer, which usually takes about 3 s.
- Never use port 5173. `pnpm dev` and the repo's own `pnpm e2e` use it, and another checkout of this repo often holds it. The repo's `e2e.config.ts` sets `reuseExisting: true`, so `pnpm e2e` silently drives whatever already answers on :5173, possibly another branch's server. Verification uses `e2e.verify.config.ts` (repo root), which starts and reuses nothing and points at `DONUT_VERIFY_PORT`.
- The server binds `[::1]` only. Use `localhost`, not `127.0.0.1`, for real requests. The widget journey's `127.0.0.1` host page is served by a route mock, not by the server.
- One instance per checkout: state is in `.e2e/verify/state/`. Several checkouts can each run one instance side by side on different ports. `up` refuses a port that something else holds.
- Mode is always testnet (`donut-test`). Mainnet (`--mode mainnet`) is not for verification, because signing there registers real accounts.

Teardown is `$S down` (see Cleanup).

## Doctor

```sh
$S doctor
```

Read-only. Every line must be `OK`, otherwise exit 1:

- the `cf dev` process recorded at launch is alive;
- the process listening on the port descends from it, so the port is ours and not a stray or a server from another checkout;
- that listener's working directory is this checkout;
- `/api/config` answers with `testnet-v2.zerc20.io` (right network, Worker running);
- `WARN` if `HEAD` moved since launch. Vite hot-reloads `src/`, but restart after changing `cloudflare.config.ts`, `vite.config.ts`, or dependencies.

Run it first whenever anything looks off: a blank page, a timeout, or an unexpected network.

## Drive

The harness is the repo's own `e2e` framework (`@e2e-dev/web`, headless Chromium, exact locators, no model). Journeys reuse `e2e/wallet.ts`:

- `installWallet(browser, role)` injects an EIP-6963 wallet named "E2E Wallet". It signs with a fixed test key per role (`keccak256("donut-e2e/<role>")`, never funded), forwards reads to public Base Sepolia RPC, and rejects `eth_sendTransaction` with code 4001. Call it before `app.open`.
- `signedToken(role, msgKey?)` builds a valid profile link (`name: "E2E creator"`, `84532:zUSDC`, no message key by default) without the UI. A token is one base64url string: the binary payload followed by the 64-byte signature, with no `.`.

```sh
$S run tip-page                       # all its tests, desktop + phone targets
$S run maker widget -- --target desktop
$S run tip-page -- --grep tip-send    # one sub-feature by its ID in the test title
$S run widget -- --headed             # watch it
```

Test titles start with the feature map's sub-feature ID. Flows that are the same at every size skip on the `phone` target (390×844), so phone-specific checks run only where a journey asserts them, like the widget's bottom sheet. Handles are roles and accessible names, for example `getByRole('button', 'Sign with your wallet')` and `getByRole('heading', 'Your button')`. For a new check, add a test to the journey and a sub-feature line to its feature file. Do not drive with coordinates.

To drive interactively instead of by spec, `pnpm exec e2e mcp --config e2e.verify.config.ts` (with `DONUT_VERIFY_PORT` set) serves the same sessions over MCP, if the session has it registered.

## Evidence

Each `run` writes to `.e2e/verify/evidence/<YYYYmmdd-HHMMSS>-<sha>/`:

- `run.log` holds the list reporter output and the exit code;
- `report.json` holds per-test results;
- `results/<test>/attempt-N/screenshots/NNN-<label>.png` holds `app.screenshot` captures, taken after every user-visible state change, before and after the action;
- `results/<test>/trace.md` holds the step trace (`--trace on`).

`$S smoke` writes `<ts>-smoke/` with `smoke.txt` (PASS/FAIL per HTTP check plus a fresh signed `TOKEN=`), `badge.svg`, and `badge.headers`.

Proof standards:

- Drive the real user path: buttons, links, and the address bar. Do not call component setters or hit internals. `signedToken` stands in only for "a creator already made a link"; proving link creation itself needs the `maker` journey.
- Capture the action and the result, not just the final screen. Each journey screenshots before and after its key action.
- Check side effects. The maker's output is the token in `location.hash`: reopen it in a fresh `app.open` (`/#<token>` and `/p#<token>`) and assert what it carries (name, "signed by 0x…"). A widget proof shows the dialog and the iframe's tip buttons, not just the host button.
- The test wallet is the only mock, and it sits at a real boundary: the EIP-6963 provider an extension would announce. Everything behind it is real: wagmi, the zERC20 SDK, zERC20 testnet storage and registration, and Base Sepolia reads. So `maker` and `dashboard` need network access and can take up to 90 s.
- Sending a tip cannot be proven end to end. The wallet refuses transactions and the test keys hold 0 USDC, so `tip-send` proves the flow up to the balance check and stops there. Report anything past that, such as the wrap tx, confirmation, or the dashboard showing the tip, as unverified unless you ran it with a funded wallet by hand.
- Report a skipped target or entry point as skipped, not as verified through another one.

## Cleanup

```sh
$S down
```

- Stops exactly the two process groups `up` recorded: `cf dev`'s, and the Vite + workerd group it spawns. TERM first, KILL after 10 s. Never `pkill node`/`vite`: other checkouts run the same commands.
- Removes `.e2e/verify/state/` and keeps `.e2e/verify/evidence/`, which is gitignored via `.e2e/*`. Delete old evidence runs by hand when they are no longer needed.
- Journeys leave no server state, because donut has none. `maker` and `dashboard` register the fixed `creator` test key with zERC20 testnet storage once. That is reused across runs, is harmless, and has nothing to clean up.
- After a failed or interrupted run, still run `$S down`, then `ss -ltnp | grep <port>` to confirm the port is free.

## Helpers

- `scripts/donut-verify` (executable): `up | doctor | run | smoke | down`, as shown above. Its usage prints with no arguments.
- `journeys/*.e2e.ts`: one spec file per feature, run through `$S run <name>`. Running them directly needs `DONUT_VERIFY_PORT=<port> pnpm exec e2e run --config e2e.verify.config.ts --output .e2e/verify/evidence/<dir> <file>`.
- `e2e.verify.config.ts` (repo root, because e2e resolves `tests` and `--output` from the config's folder) defines desktop and phone targets, one worker, and no app command.

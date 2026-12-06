---
name: verify-donut
description: Prove a donut change works for users by driving the running app (maker on /, tip page /p#<token>, w.js widget, dashboard, badge and config routes) in a real Chromium with a test wallet, on a private testnet dev server. Use when asked to verify, demo, screenshot, or reproduce behavior in the app rather than only run unit tests.
---

# Verify donut

`verify/donut-verify` does the mechanics (run it without arguments for usage): `up [port]` starts a private dev server, `doctor` checks it is ours and on testnet, `run <journey> [-- --grep <id>]` drives `verify/journeys/*.e2e.ts` and saves screenshots under `.e2e/verify/evidence/`, `smoke` checks the HTTP routes, `down` stops it. Run `down` even after a failure.

What counts as proof:

- Drive the real user path (buttons, links, the address bar), not component state. Add a test to the journey for a new check; its title starts with the sub-feature ID.
- Capture the action and its result. Prove a made link by reopening its token in a fresh `app.open`, not by the screen that made it.
- The test wallet is the only mock. Everything behind it is real zERC20 testnet, so `maker` and `dashboard` need network and can take 90 s.
- The test keys hold 0 USDC and the wallet refuses transactions. A tip is provable only up to the balance check; report anything after it (wrap, thank-you card, dashboard balances) as unverified. `test.todo` entries are not verified.
- Report a skipped target or entry point as skipped, never as verified through another path.

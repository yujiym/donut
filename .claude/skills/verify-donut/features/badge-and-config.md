# Badge and config

The Worker answers two routes itself. `/badge.svg?text=…&label=…` is a README badge whose text is escaped and length-limited. `/api/config` gives the client the zERC20 network URL. Every other `/api/*` is a JSON 404, because donut has no profile API. Page routes fall through to the SPA.

## Sub-features

- `badge-render` makes `/badge.svg?text=…` return `image/svg+xml` with the text shown and markup escaped.
- `config-network` makes `/api/config` return `{"networkUrl": ".../network.json"}`, the testnet URL in verification.
- `api-stateless` makes `/api/profiles/<x>` return 404.
- `spa-routes` makes `/p`, `/embed`, `/widget`, and `/dashboard` serve the app shell, and `/w.js` serve the loader.

## How to get to it (user POV)

- A README renders `![Tip privately](https://<host>/badge.svg?text=You)`. The maker's "Markdown (GitHub README)" snippet makes it.
- The browser app fetches `/api/config` on load.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions. No browser needed.

- **All checks.** Run `$S smoke`. Every line of `smoke.txt` is `PASS`, and it ends with a fresh `TOKEN=…` you can open at `/p#<token>`.
- **Badge capture.** The same command saves `badge.svg` and `badge.headers` for `text=verify run`. The headers show `Content-Type: image/svg+xml; charset=utf-8` and `Cache-Control: public, max-age=86400`, and the SVG contains `verify run`.

## Gotchas

- `smoke-api.ts` takes the origin as its first argument and defaults to `http://localhost:5173`. Always go through `$S smoke`, which passes the private port.
- Text is cut at 40 characters and the label at 24. A long-text badge rendering truncated is correct.

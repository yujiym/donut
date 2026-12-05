# Widget

`w.js` defines two Web Components a creator pastes on their own site. `<donut-button>` draws a styleable button that opens a dialog, a bottom sheet on phones, with the tip page in an iframe. `<donut-widget>` renders the tip form inline in an iframe. Payment always happens inside the iframe on the donut origin.

## Sub-features

- `widget-button` opens a dialog with an iframe on tap. The iframe shows the donut chips (`1 donut, 2 USDC` …) and, with no wallet in the iframe, an "Open to tip with your wallet" link that opens `/p#<token>` in a new tab. `Escape` closes it. On phone the dialog is a bottom sheet flush with the viewport bottom.
- `widget-inline` makes `<donut-widget profile=…>` show the compact tip form (`1 donut, 2 USDC`) inline.
- `widget-style` (not in the journey yet) applies button attributes (`label`, `icon`, `color`, `text-color`, `size`, `variant`, `radius`, `floating`, `open="tab"`) and the CSS variables `--donut-color`, `--donut-text-color`, `--donut-radius`, `--donut-font`, `--donut-shadow` (attributes win). Both elements take `token` to preselect a coin. `<donut-widget>` also takes `width` and `hide-title`. The source of truth is `public/w.js`.

## How to get to it (user POV)

- A visitor opens a third-party page that includes `<script src="https://<host>/w.js" async>` and a `<donut-button>` or `<donut-widget>`.
- The creator copies the code from the maker's "Paste into your site" snippet.
- The no-script fallback is the "iframe (no script)" snippet, `/embed#<token>`.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions. The host page is a route mock at `http://127.0.0.1:<port>/__host` that loads the real `http://localhost:<port>/w.js`. The config grants Chrome `local-network-access`.

- **Host page.** Open the host page (declared UTF-8) with `<donut-button label="Send a donut">`. Run `$S run widget` (both targets, `widget-button`). Screenshot `widget-button on host page`.
- **Open.** Tap `Send a donut`. A `dialog` shows and the iframe has a `1 donut, 2 USDC` button and an `Open to tip with your wallet` link. Screenshot `widget-button dialog open with iframe`. On phone, the dialog's bottom equals `innerHeight`.
- **Close.** Press `Escape`. The dialog is hidden. Screenshot `widget-button closed by Esc`.
- **Inline.** Open a host page with `<donut-widget>` (`widget-inline`, desktop). The inline iframe shows `1 donut, 2 USDC`. Screenshot `widget-inline form rendered`.

## Gotchas

- Without the `local-network-access` grant, Chrome blocks a loopback page from loading loopback `w.js`. The symptom is a host page with no button.
- The button lives in shadow DOM. Role locators reach it. Page CSS reaches it through `donut-button::part(button|icon|label)` and `donut-widget::part(frame)`. The dialog (`dialog`, `close`, and its `frame`) sits in a separate shadow host appended to `<body>`, so `donut-button::part(dialog)` matches nothing. Role locators and `iframe[part="frame"]` still find it.
- The mocked host page must declare `<meta charset="utf-8">`. The dev server serves `w.js` as `text/javascript` with no charset, so on a page without one the button's 🍩 renders as mojibake.
- The dev server binds `[::1]`. Keep `w.js` on `localhost`. Only the mocked host page may use `127.0.0.1`, which also makes it cross-origin, as on a real site.

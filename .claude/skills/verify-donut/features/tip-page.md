# Tip page

`/p#<token>` shows a creator's signed profile ("✓ Signed by 0x…") and a "Buy <name> a donut" card. The page refuses links whose signature does not match the address they pay. Tips are priced in donuts: chips `🍩 ×1`, `×3`, `×5` (2, 6, 10 USDC; JPYC is 300 per donut) beside a free amount field, default ×1. With one browser wallet the tip button pays with it and "or WalletConnect" is offered. Without a browser wallet the same button pays through WalletConnect. An encrypted message box shows only when the link carries a message key. The tip goes through wagmi and the zERC20 SDK.

## Sub-features

- `tip-verify` refuses a link signed by another key with "This link was not signed by the account it pays".
- `tip-no-wallet` with no browser wallet shows the creator, `Buy E2E creator a donut`, and an enabled `Tip 2 USDC` that pays through WalletConnect. The `WalletConnect` link is hidden.
- `tip-send` with a wallet shows `Tip 2 USDC` and `WalletConnect`. Choosing `5 donuts, 10 USDC` makes it `Tip 10 USDC`. Tapping it runs the flow up to the balance check, "Your wallet holds 0 USDC: not enough for this tip."
- `tip-coin-change`: an error belongs to the coin it was tried with. Picking another coin under Pay with clears it.
- `tip-amount` (not in the journey yet) types a non-donut amount in the `Amount in USDC` field, which shows the unusual-amount warning.
- `tip-message` (not in the journey yet) needs `signedToken('creator', <msgKey>)`. It shows a `Message (optional)` box. The "encrypted so only the creator can read it" note shows only in the compact widget form. No form renders a "Your name (optional)" field.

## How to get to it (user POV)

- Open a creator's link `https://<host>/p#<token>`.
- Use "Or share the link" on the maker's result.
- Use "Open to tip with your wallet" from a compact widget when no wallet is present.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions. Tokens come from `signedToken('creator')`. The forged one keeps the creator token's bytes except the last 64, which come from the `someone-else` token (the signature), re-encoded as base64url.

- **Forged link.** Open `/p#<forged token>`. Run `$S run tip-page -- --target desktop --grep tip-verify`. The refusal text shows. Screenshot `tip-verify forged link refused`.
- **No wallet.** Open `/p#<token>` with no wallet installed (`--grep tip-no-wallet`). The `E2E creator` heading, `Buy E2E creator a donut`, and an enabled `Tip 2 USDC` show, and `WalletConnect` does not. Screenshot `tip-no-wallet creator shown, WalletConnect tip button`. Tapping it would open the WalletConnect modal, which the journey does not drive.
- **Tip.** Install the `tipper` wallet and open `/p#<token>` (`--grep tip-send`). `Tip 2 USDC` and `WalletConnect` show. Choose `5 donuts, 10 USDC`, and `Tip 10 USDC` is enabled. Screenshot `tip-send before tap…`. Tap it. The balance-check error shows. Screenshot `tip-send balance check refused`.
- **Coin change.** Install the `tipper` wallet and open a link that takes USDC on Sepolia and on Base Sepolia (`--grep tip-coin-change`). Tap `Tip 2 USDC`, and the balance-check error shows. Screenshot `tip-coin-change Sepolia refused`. Pick Base Sepolia under Pay with, and the error is gone. Screenshot `tip-coin-change Base Sepolia picked, error gone`.

## Gotchas

- `tip-send` cannot pass the balance check. The test keys hold 0 USDC and the test wallet refuses `eth_sendTransaction`. The thank-you screen ("Thank you! 🎉", "View transaction") is unverified by this skill. Say so instead of claiming it.
- The amount buttons and the tip button wait for the zERC20 token list. "Could not reach zERC20: …" means the testnet is unreachable, not a UI bug.
- The tip button's name includes amount and symbol (`Tip 10 USDC` after choosing `5 donuts, 10 USDC`). With several announced wallets it opens a picker of `Tip <amount> with <wallet>` buttons.
- "Open this page in a browser with a wallet…" is effectively unreachable in a browser: the WalletConnect connector is always registered, so it stands in when no wallet is announced.

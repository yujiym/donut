# Tip page

`/p#<token>` shows a creator's signed profile and lets a supporter tip with a browser wallet. The page refuses links whose signature does not match the address they pay. Without a wallet it explains how to tip. With one, it picks a preset or custom amount, an optional encrypted message, and sends the tip through wagmi and the zERC20 SDK.

## Sub-features

- `tip-verify` refuses a link signed by another key with "This link was not signed by the account it pays".
- `tip-no-wallet` shows the creator and "Open this page in a browser with a wallet…" when there is no wallet.
- `tip-send` with a wallet enables `Tip 1 USDC`. Tapping it runs the flow up to the balance check, "Your wallet holds 0 USDC: not enough for this tip."
- `tip-amount` (not in the journey yet) uses `Other` to show an `Amount` field and the unusual-amount warning.
- `tip-message` (not in the journey yet) uses `Message (optional)` and `Your name (optional)` to show the "encrypted so only the creator can read it" note.

## How to get to it (user POV)

- Open a creator's link `https://<host>/p#<token>`.
- Use "Or share the link" on the maker's result.
- Use "Open to tip with your wallet" from a compact widget when no wallet is present.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions. Tokens come from `signedToken('creator')`. The forged one joins the creator's payload with the `someone-else` signature.

- **Forged link.** Open `/p#<payload>.<other signature>`. Run `$S run tip-page -- --target desktop --grep tip-verify`. The refusal text shows. Screenshot `tip-verify forged link refused`.
- **No wallet.** Open `/p#<token>` with no wallet installed (`--grep tip-no-wallet`). `E2E creator` and the wallet hint show. Screenshot `tip-no-wallet creator shown, wallet hint`.
- **Tip.** Install the `tipper` wallet and open `/p#<token>` (`--grep tip-send`). `Tip 1 USDC` is enabled. Screenshot `tip-send before tap…`. Tap it. The balance-check error shows. Screenshot `tip-send balance check refused`.

## Gotchas

- `tip-send` cannot pass the balance check. The test keys hold 0 USDC and the test wallet refuses `eth_sendTransaction`. The thank-you screen ("Thank you! 🎉", "View transaction") is unverified by this skill. Say so instead of claiming it.
- The amount buttons and the tip button wait for the zERC20 token list. "Could not reach zERC20: …" means the testnet is unreachable, not a UI bug.
- The tip button's name includes amount and symbol (`Tip 5 USDC` after choosing `5 USDC`), and gains ` with <wallet>` when several wallets are announced.

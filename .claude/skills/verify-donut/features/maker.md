# Maker

On the top page a creator picks accepted tokens, optionally a name and bio, styles a button with a live preview, signs once or more with their wallet, and gets embed code, a link, and a README badge. The signed token sits in the address bar (`/#<token>`), so reopening that URL brings the same page back for editing. Nothing is stored on a server.

## Sub-features

- `maker-create` makes a named button and signs it, so the code and link appear.
- `maker-reopen` reopens `/#<token>`, which shows the signed state with nothing to sign, and `Edit Accepts` shows the saved name.
- `maker-link` opens the made link `/p#<token>`, which shows the name and "signed by <address>".
- `maker-resign` (not in the journey yet) changes a field after signing, which shows "Sign again to put your changes in the link."
- `maker-no-wallet` (not in the journey yet) without a wallet shows "No browser wallet found…" in step 3.

## How to get to it (user POV)

- Open `/`. Step 1 is "Accepts", step 2 "Look", step 3 "Sign" (or "Your button" once signed).
- Open `/#<token>` from a bookmark to edit an existing link.
- Open `/widget#<token>`, the old builder URL, which redirects to `/#<token>`.
- Choose "Make one" on `/dashboard`, or "Get your own" on a tip page.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions from the README, including network access. Signing runs `seedFromSignature`, zERC20 registration on first use, and the profile signature against testnet.

- **Name it.** Open "📝 More: name, bio, avatar, amounts, messages" and fill `Name` with `Verify creator`. Run `$S run maker -- --target desktop` (test `maker-create`). The field holds the value.
- **Step through.** Choose `Next` twice. The "Sign with your wallet" button shows. Screenshot `maker-create before signing`.
- **Sign.** Choose `Sign with your wallet`. Within 90 s the heading `Your button` appears with a `<donut-button profile=…` snippet. Screenshot `maker-create signed, code shown`.
- **Reopen.** The journey reads `location.hash`, checks it is `payload.signature`, and opens `/#<token>` fresh. `Your button` shows, `Sign with your wallet` is hidden, and after `Edit Accepts` the `Name` field reads `Verify creator`. Screenshot `maker-reopen prefilled from link`.
- **Link works.** Open `/p#<token>`. `Verify creator` and `signed by 0x…` (the creator test address) show. Screenshot `maker-link tip page of the new link`.

## Gotchas

- Step 1's `Next` is disabled until at least one token is picked. The default draft picks tokens once the token list loads from testnet, so a slow load holds it disabled.
- With more than one announced wallet the button reads `Sign with <wallet name>`. Journeys install exactly one.
- The first signature for a new role registers it with zERC20 testnet, which is slower. The `creator` key is already registered and is reused on purpose.
- The draft and last token persist in this browser's localStorage. Each e2e attempt is a fresh profile, so this only matters when driving by hand.
- Proof of creation is the reopened link, not the success heading. The token is the only output.

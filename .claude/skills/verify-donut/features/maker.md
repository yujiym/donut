# Maker

On the top page a creator picks accepted tokens and whether to take messages, optionally a name, bio and avatar for their tip page, styles a button with a live preview, signs with a browser wallet or a passkey, and gets embed code, a link, and a README badge. The signed token, one base64url string of the binary payload plus its signature, sits in the address bar (`/#<token>`), so reopening that URL brings the same page back for editing. Nothing is stored on a server.

## Sub-features

- `maker-steps` walks the four steps: "Take messages…" sits in Coins (checked by default), "Customize page" previews the tip page header (name, bio) as it is typed, and "Customize button" follows with `Edit Customize page` folded above. Runs on desktop and phone.
- `maker-reauthorize` signs with a strict test wallet (signing needs `eth_requestAccounts` on each page load, like Rabby on a page it has not been connected to), reloads, edits, and signs again: no "not authorized" (4100) error.
- `maker-create` makes a named button and signs it, so the code and link appear.
- `maker-reopen` reopens `/#<token>`, which shows the signed state with nothing to sign, and `Edit Customize page` shows the saved name.
- `maker-link` opens the made link `/p#<token>`, which shows the name and "✓ Signed by 0x1234…abcd".
- `maker-legacy-url` opens the old builder URL `/widget#<token>`, which redirects to `/#<token>` and shows `Your link and code`.
- `maker-resign` (not in the journey yet) changes a field after signing, which shows "Sign again to put your changes in the link."
- `maker-no-wallet` (not in the journey yet): with no wallet announced, step 4 defaults to the `Passkey` account card (`Sign with passkey`, `New passkey`). "No browser wallet found…" shows only after choosing `Browser wallet`.
- `maker-passkey` (unreachable: needs a WebAuthn authenticator with PRF) signs with a new passkey, then warns that the passkey works only on this hostname and links "Back up its recovery phrase" to `/dashboard`.

## How to get to it (user POV)

- Open `/`. Step 1 is "Coins" (tokens, messages), step 2 "Customize page" (name, bio, avatar, with a header preview), step 3 "Customize button" (the look), step 4 "Finalize" (or "Your link and code" once signed). Step 4 has two account cards, `Browser wallet` and `Passkey`.
- Open `/#<token>` from a bookmark to edit an existing link.
- Open `/widget#<token>`, the old builder URL, which redirects to `/#<token>`.
- Choose "Make one →" on the signed-out `/dashboard`, "Make a button" in its account menu, or the "Made with 🍩" footer link on a tip page.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions from the README, including network access. Signing runs `seedFromSignature`, zERC20 registration on first use, and the profile signature against testnet.

- **Name it.** Choose `Next` to step 2, "Customize page", and fill `Name` with `Verify creator`. Run `$S run maker -- --target desktop` (test `maker-create`). The field holds the value.
- **Step through.** Choose `Next` twice more. The "Sign with your wallet" button shows. Screenshot `maker-create before signing`.
- **Sign.** Choose `Sign with your wallet`. Within 90 s the heading `Your link and code` appears with a `<donut-button profile=…` snippet. Screenshot `maker-create signed, code shown`.
- **Reopen.** The journey reads `location.hash`, checks it is one base64url string with no `.`, and opens `/#<token>` fresh. `Your link and code` shows, `Sign with your wallet` is hidden, and after `Edit Customize page` the `Name` field reads `Verify creator`. Screenshot `maker-reopen prefilled from link`.
- **Link works.** Open `/p#<token>`. `Verify creator` and `Signed by 0x…` (the creator test address, shortened) show. Screenshot `maker-link tip page of the new link`.
- **Old URL.** Open `/widget#<token>` (`--grep maker-legacy-url`). The address becomes `/#<token>` and `Your link and code` shows. Screenshot `maker-legacy-url redirected to the maker`.

## Gotchas

- Step 1's `Next` is disabled until at least one token is picked. The default draft picks tokens once the token list loads from testnet, so a slow load holds it disabled.
- With more than one announced wallet the button reads `Sign with <wallet name>`. Journeys install exactly one.
- The first signature for a new role registers it with zERC20 testnet, which is slower. The `creator` key is already registered and is reused on purpose.
- "Take messages with tips (encrypted to you, on chain)" is on by default, so a made link carries a message key. `signedToken` does not, unless you pass `msgKey`.
- The draft and last token persist in this browser's localStorage. Each e2e attempt is a fresh profile, so this only matters when driving by hand.
- Proof of creation is the reopened link, not the success heading. The token is the only output.

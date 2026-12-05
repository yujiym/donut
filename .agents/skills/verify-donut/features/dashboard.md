# Dashboard

`/dashboard` ("Open your dashboard") lets a creator open their account with the browser wallet they signed their link with, or with a passkey or its 24-word recovery phrase. A wallet signs once to unlock the private zERC20 account on this device. The page then shows what they received (Received, one row per token; Recent tips), decrypted tip messages (Messages), and, on a row with a spendable balance, a `Withdraw` button that opens the withdrawal form under it. Passkey and phrase accounts get a "Back up your recovery phrase" banner on top. The account menu (top right) holds the zERC20 ID, `Copy zERC20 ID`, `Make a button`, and `Sign out`.

## Sub-features

- `dashboard-open` connects the wallet and signs, then shows the empty account: `Received` with "Nothing yet. Tips show here…", `Messages` with "No messages yet.", and no `Withdraw` button.
- `dashboard-account` opens the account menu (button "Account <address>"): it shows "zERC20 ID zerc20id…", and `Sign out` returns to "Open your dashboard".
- `dashboard-remember` reloads an open account: a spinner shows (never the connect screen) until it reopens without a wallet prompt or a new signature (the seed is kept in IndexedDB, sealed with a non-extractable key). After `Sign out`, a reload shows "Open your dashboard" again.
- `dashboard-footer` follows the footer's `How it works` to `/#how-it-works`, which scrolls the top page to that section and is not read as a link token.
- `dashboard-passkey` (unreachable: needs a WebAuthn authenticator with PRF) chooses `Passkey`, then `Open with passkey`. The backup banner's `Show` reveals 24 words.
- `dashboard-phrase` (unreachable without a phrase from `dashboard-passkey`) chooses `Use recovery phrase`, pastes the 24 words, and `Open with recovery phrase` shows the same zERC20 ID.
- `dashboard-received` (unreachable with test keys) lists tips under `Received` and `Recent tips`, with decrypted entries under `Messages`.
- `dashboard-withdraw` (unreachable with test keys) opens the form from a row's `Withdraw`: `Amount` (or `Max`) and `Quote fee` get a fee quote, then `Withdraw <amount>`.

## How to get to it (user POV)

- Open `/dashboard` directly. The account choice defaults to `Browser wallet` when one is announced, otherwise `Passkey`.
- Use the "Dashboard" link in the site footer (hidden on the dashboard itself), "dashboard" in the maker's result text, or "Back up its recovery phrase" after making a passkey account.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions with network access. The `creator` test key is registered with zERC20 testnet.

- **Before connect.** Open `/dashboard` with the `creator` wallet. Run `$S run dashboard -- --target desktop`. Screenshot `dashboard-open before connect`.
- **Connect.** Choose `Connect wallet`. Status goes "Connecting your wallet…" then "Sign once to unlock…". Within 90 s the account menu (short address), `Received` with "Nothing yet…", and `Messages` with "No messages yet." show, and no `Withdraw` button shows. Screenshot `dashboard-open connected`.
- **Account menu.** Connect as above, then choose `Account <address>` (`--grep dashboard-account`). "zERC20 ID zerc20id…" shows. Screenshot `dashboard-account menu`. Choose `Sign out`, and the heading `Open your dashboard` shows. Screenshot `dashboard-account signed out`.
- **Reload stays open.** Connect, then reload (`--grep dashboard-remember`). A `Loading` spinner shows and `Open your dashboard` does not. Screenshot `dashboard-remember reloading`. `Received` shows again and the wallet's signature count is unchanged. Screenshot `dashboard-remember reloaded`. Sign out and reload, and `Connect wallet` shows within 30 s. Screenshot `dashboard-remember signed out and reloaded`.
- **Footer.** With no wallet, open `/dashboard` and choose the footer's `How it works` (`--grep dashboard-footer`, both targets). The `How it works` heading is in the viewport and no "not a valid donut link" error shows. Screenshot `dashboard-footer how it works`.

## Gotchas

- The test accounts never receive tips, so balances are zero and the lists are empty. `dashboard-received` and `dashboard-withdraw` need a real tip from a funded tipper and about 10–20 minutes of screening. That is out of scope for this skill, so report them as unverified, never as passed.
- Switching the account in the wallet drops the session back to the connect screen. Journeys use one account.
- A row's `Withdraw` button shows only with a spendable balance. Its absence on an empty account is correct, not a regression.

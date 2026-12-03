# Dashboard

`/dashboard` lets a creator connect the wallet they signed their link with, sign once to unlock their private zERC20 account on this device, and see what they received (Received, Recent tips), decrypted tip messages (Messages), and, once something is spendable, a withdrawal form (Withdraw).

## Sub-features

- `dashboard-open` connects the wallet and signs, then shows the empty account: `Received` with "Nothing yet. Tips show here…", `Messages` with "No messages yet.", and no `Withdraw` section.
- `dashboard-received` (unreachable with test keys) lists tips under `Received` and `Recent tips`, with decrypted entries under `Messages`.
- `dashboard-withdraw` (unreachable with test keys) shows the `Withdraw` section only with a spendable balance, where `Amount` and `Quote fee` get a fee quote, then `Withdraw`.

## How to get to it (user POV)

- Open `/dashboard` directly.
- Use the "Dashboard" link in the top page footer, or "dashboard" in the maker's result text.

## Driving it with donut-verify

Preconditions:

- Baseline preconditions with network access. The `creator` test key is registered with zERC20 testnet.

- **Before connect.** Open `/dashboard` with the `creator` wallet. Run `$S run dashboard -- --target desktop`. Screenshot `dashboard-open before connect`.
- **Connect.** Choose `Connect wallet`. Status goes "Connecting your wallet…" then "Sign once to unlock…". Within 90 s the account badge (`zerc20id…`), `Received` with "Nothing yet…", and `Messages` with "No messages yet." show, and the `Withdraw` heading is absent. Screenshot `dashboard-open connected`.

## Gotchas

- The test accounts never receive tips, so balances are zero and the lists are empty. `dashboard-received` and `dashboard-withdraw` need a real tip from a funded tipper and about 10–20 minutes of screening. That is out of scope for this skill, so report them as unverified, never as passed.
- Switching the account in the wallet drops the session back to the connect screen. Journeys use one account.
- `Withdraw.tsx` returns nothing without a spendable balance. A missing Withdraw heading on an empty account is correct, not a regression.

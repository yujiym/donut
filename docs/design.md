# donut: private tips and a simple shop on zERC20

## Goal

Like buymeacoffee / tip.md / Gumroad, accept **tips** and **fixed-price sales** through a link or an embedded widget. Payments use [zERC20](https://docs.zerc20.io), so that **the recipient and the total received cannot be seen onchain**.

There are three principles.

- **Non-custodial**: the operator holds no funds and no key that can move funds.
- **Stateless**: the server (Cloudflare Worker) has no DB and stores nothing. The creator signs the profile and products and puts them in the link. Messages are encrypted and carried in the payment transaction.
- **Set up without visiting the zERC20 site**: the creator, tippers, and buyers never open the zERC20 site or app. Registration takes only signatures on donut.0x7.sh, and the creator does not need to run a server.

The domain is `donut.0x7.sh`.

## Concept

### What it promises

Two promises, both against an observer of the chain:

1. **A creator's income cannot be added up.** Every payment lands at a fresh burn address only the creator can spend.
2. **A supporter's support cannot be pinned to a creator.** Tipper A's wrap is visible, but not whom it paid.

What it does not promise, and says so in the UI:

- The payer's address, amount, and time are public (path A). Only the link to the recipient is hidden.
- Small anonymity sets break promise 2. A wrap that carries a calldata tail is recognizable as donut.0x7.sh traffic, so its recipient is one of the donut.0x7.sh creators, and an unusual amount narrows it to one ([Privacy limits](#privacy-limits-also-stated-in-the-ui)).
- The operator is trusted for code integrity. The iframe decides where payments go, so a malicious deploy of donut.0x7.sh could redirect them. Non-custodial means we hold no funds or keys, not that the served code needs no trust.

### Two trust tiers

| | Tip | Shop |
| --- | --- | --- |
| Our server on the payment path | No | Yes, the claim Worker |
| What the operator can learn | Nothing beyond what a chain observer sees | Which tx paid for which creator's product, at claim time |
| What the operator holds | Nothing | The sealing key, so it can open every product's K or URL |
| Moving parts | Token, SDK deposit, sealed message | Plus wasm in the Worker, sealing keys and rotation, tag, salt read-back, ASP checks, purchase records |

Tip is the core and ships first. Shop is a second tier with weaker guarantees and several times the moving parts. It starts only after spikes 1 to 5 pass, and its UI states the weaker guarantees.

## Pages

| Path | Content | Status |
| --- | --- | --- |
| `/` | Name and tokens → customize the look (live preview) → sign with a wallet → show the link and embed code. `/#<token>` opens an existing link prefilled, so the same page edits and restyles it. Signing also sets up the creator's zERC20 account | Tip implemented; picking **Shop** planned |
| `/dashboard` | Receipt history (tips and sales in one list: time, amount, token, chain, message, product, status screening / settling / spendable), balance, withdrawal | List view planned (now: balance, messages, withdrawal) |
| `/p#<token>` | Standalone tip and purchase page (link-based receiving) | Tips implemented, purchases planned |
| `/embed?<look>#<token>` | Contents of the widget iframe | Tips implemented |
| `/widget#<token>` | Redirects to `/#<token>` (the builder moved to `/`) | Implemented |
| `/r#<purchase record>` | Page where a buyer downloads again later | Planned |

## Setup

### Tip widget

On first setup the creator makes 3 signatures (2 if already registered with zERC20). No tx, gas, server, or zERC20 site visit is needed.

```mermaid
flowchart TD
  A["Open the donut.0x7.sh top page"] --> B["Pick the Tip widget"]
  B --> C["Set look and accepted tokens<br/>live preview, no wallet needed"]
  C --> D["Enable receiving<br/>connect EOA"]
  D --> E["Signature 1: seedFromSignature<br/>create seed and receiving keys"]
  E --> F{"Registered with zERC20?"}
  F -- "No" --> G["Signature 2: register via Wallet.open<br/>no zERC20 site needed"]
  F -- "Yes" --> I["Signature 3: sign the profile token"]
  G --> I
  I --> J["Copy the embed code<br/>donut-button / donut-widget / link"]
  J --> K["Paste it on your site"]
  K --> L["View history and messages on /dashboard"]
```

1. On the top page, pick "Tip" and set the name, icon, color, text, and accepted tokens. Amounts are not set per creator ([Tip amounts](#tip-amounts)). No wallet is needed up to here, and the button preview shows a testnet demo link. Nothing is saved: after signing, the address bar holds `/#<token>`, so a bookmark brings the page back for editing.
2. "Enable receiving" connects the wallet (only the connection approval, no signature). Contract accounts are not supported. EOAs delegated with 7702 are supported (wallet.ts:437-439).
3. **Signature 1**: `seedFromSignature` creates the seed, and the message key is also derived from it. The seed never leaves the device.
4. **Signature 2 (first time only)**: `Wallet.open` registers the creator as a payee in zERC20 storage (wallet.ts:405-406, 437-449).
5. **Signature 3**: sign the profile token. Adding a Shop later only means adding the product field to the same token and signing it again.
6. Copy and paste the embed code (`<donut-button>` / `<donut-widget>`, link, README badge, iframe).

### Shop widget

The number of signatures is the same as for Tip. If Tip is already set up, the only extra signature is one on the token. The sealing AAD includes the creator's address, so the wallet is connected before sealing.

```mermaid
flowchart TD
  A["Open the donut.0x7.sh top page"] --> B["Pick the Shop widget"]
  B --> C["Enter product, fixed price, token, and release timing"]
  C --> H{"Already set up for Tip?"}
  H -- "No" --> I["Connect EOA<br/>Signature 1 seed and Signature 2 first registration"]
  H -- "Yes" --> P["Get public key pk via lookupRecipient<br/>no signature needed"]
  I --> P
  P --> D{"How to deliver the file"}
  D -- "Recommended" --> E["Encrypt with key K in the browser<br/>host the .enc anywhere and paste the URL"]
  D -- "Simple" --> F["Paste an unlisted URL"]
  E --> G["Seal K or the URL to the Worker public key<br/>AAD is creator address and productId"]
  F --> G
  G --> J["Add product field and pk to the token"]
  J --> K["Signature: sign the token"]
  K --> L["Copy the embed code<br/>donut-buy / link"]
  L --> M["Paste it on your site"]
  M --> N["List sales and tips on /dashboard"]
```

There are two ways to deliver the file.

| Mode | Creator's work | What the Worker sees |
| --- | --- | --- |
| **Recommended: encrypt in the browser** | The dashboard encrypts the file with a random key K. The creator hosts the ciphertext (.enc) publicly anywhere (R2, S3, GitHub Release, etc.) and pastes its URL | Only key K. Neither the file contents nor the download pass through the Worker |
| **Simple: unlisted URL** | Just paste an unlisted URL (a secret link on Dropbox, Drive, etc.) | The URL |

In both modes, K or the URL is sealed with the Worker's public key and **bound to the creator and product by the AAD** ([Sealing and keys](#sealing-and-keys)).

## Purchase flow (Shop)

The buyer only connects a wallet and approves 2 txs (1 for ETH). There is no message signature.

```mermaid
sequenceDiagram
  participant B as Buyer
  participant P as donut.0x7.sh iframe
  participant S as zERC20 storage
  participant X as Chain
  participant W as Our Worker, no DB
  participant C as Creator
  P->>P: Verify the token signature<br/>show signer address and zERC20 ID
  B->>P: Pick a product and connect wallet
  P->>S: depositTransactions with a throwaway account<br/>write a deposit record with the salt
  P->>S: refresh with own viewKey and read the salt back
  P->>P: Self-check with burnAddressOf<br/>save the purchase record in IndexedDB
  P->>P: calldata tail = tag 32 bytes + sealed memo
  B->>X: Send approve and wrap(price, burn) + tail one at a time
  X-->>P: N confirmations
  P->>W: claim: token, productId, chainId, txHash, salt
  W->>W: Check token signature and product<br/>burn = burnAddressOf(chainId, pk, salt)
  W->>X: Fetch tx and receipt
  W->>W: Check tx.to, receiver, tag, Transfer, Committed, confirmations
  W-->>P: Unsealed K or URL
  P->>P: Fetch the ciphertext, decrypt in the browser, and save
  C->>S: sync on /dashboard<br/>find the payment from the deposit record and show it as a sale
```

1. The iframe verifies the token signature and shows the price, the signer's address, the zERC20 ID, and a privacy notice.
2. The buyer connects a wallet.
3. Call `depositTransactions({ token, amount: price, to: accountId(creator) })` with a throwaway zERC20 account. The SDK finds a new burn address for the creator, writes a deposit record (storage-sdk `kind: 'deposit'`, not a note) containing the salt (`burnSalt`) to storage, and then returns the txs (wallet.ts:1428-1447). This takes about 8 to 10 seconds.
4. **Read the salt back.** The Wallet object discards the salt (sync.ts:166, 185-201), but it remains in storage. Convert the throwaway account's `viewKey()` (wallet.ts:397-399) into a storage-sdk ViewKey, read the record you wrote (direction `outgoing`, kind `deposit`) with `refresh(client, view, emptyState(...))`, and take the `burnSalt` that matches the wrap receiver (storage-sdk formats.ts:161-172). Before sending, save the purchase record (salt, product, burn address) in IndexedDB and in a `/r#…` link, and add the txHash after the wrap is sent. This allows downloading again later.
5. Append "tag 32 bytes + sealed memo" to the end of the wrap calldata, and send approve and wrap one at a time (no batch sending).
6. Wait for the required number of confirmations (N), then claim with the Worker.
7. Use the K (or URL) returned by the Worker to fetch the file and decrypt it in the browser.

## Purchase verification (stateless)

### Verifying a claim

The Worker checks `POST /api/shop/claim {token, productId, chainId, txHash, salt}`, cheapest checks first.

1. **token**: recover the signer from personal_sign and confirm it matches the address in the token. If `exp` is set, compare it with the payment block's timestamp, not the claim time, so a buyer who paid before expiry can still claim during confirmations, screening, or a later re-download. The productId must be in the product field, and the chainId and token (currency) must match the product. The zERC20 token, ledger, and RPC addresses come only from the Worker's own network.json (no values from the request are used).
2. **burn address**: compute `B = burnAddressOf(chainId, token.pk, salt)` in wasm. A wrong chain, a wrong pk, or a salt without PoW yields `undefined`, and the claim is rejected. B is an address only the creator's key can spend, so "paying yourself to pass" is not possible. This is the same condition under which the creator's wallet recognizes a payment (sync.ts:244-252).
3. **tx and receipt** (`eth_getTransactionByHash` / `eth_getTransactionReceipt`): confirm all of the following.
   - status is success.
   - `tx.to` is the zERC20 token.address for that token (the wrap target, wallet.ts:1770-1771).
   - The input selector is `wrap(uint256,address)`, receiver == B, and amount >= price.
   - The receipt has a `Committed` from the ledger (`log.address == ledger`) with `fields[0] = 0xddf252ad<<32 | tokenId`, `fields[2] = B`, `fields[3] >= price` (sync.ts:677-692). For ERC20, also confirm `Transfer(to=B, value>=price)` with `log.address == token.address`. Any contract can emit a fake Transfer, so always check the emitter.
   - Confirmations are at least N for that chain.
4. **tag**: confirm `input[68:100] == keccak256("donut-shop/v1" || chainId || creatorAddr || offerDigest || salt)`, where `offerDigest` is the hash of the canonical signed product (id, asset, price, release, sealed payload, kid). Binding only the productId would let a payment for an earlier version of the offer unlock a revised one with a new file or release rule. A tx has only one input, so one payment can release only one product. Tips, other products, other creators, and other chains fail here. Txs batched with 7702 / EIP-5792 have a different `tx.to`, so they are rejected fail-closed.
5. **Release timing**: if the product is set to `approved`, confirm that the commitment's index is below the ASP's decided count with its approval bit set (sync.ts:697-712, servers.ts:143-167), and that a proved root accepted on chain covers it (the SDK spends only below that root, spend.ts:163-170). Approval alone is not spendability. If not yet, return `202 {retryAfter}`. A decided rejection returns a terminal `403` that the buyer page explains (refund only via the creator's rage exit).
6. **Unseal**: use `SHOP_SEAL_SK_<kid>` (kid takes the form `v1`, `v2`, …) and the AAD to extract K (or the URL), and return it with `Cache-Control: no-store`.

Verification with `burnAddressOf` was tested on testnet. We confirmed that the salt can be read back from the buyer's storage, that the computed B matches the actual wrap receiver, that another chain, another pk, and salts without PoW (200/200) are all rejected, and that 1000 verifications finish in about 70ms.

### Why third parties cannot reuse a payment

- The salt is found by PoW from a random number on the order of 2^253 (core.ts:69-76). Only the buyer, the creator, and the Worker that received the claim know it. A third party watching the chain cannot reuse the txHash.
- A repeat claim by the same buyer is treated as a "re-download". The Worker is stateless, so it does not block it.
- The claim has no payer authentication: `(txHash, salt)` plus the public token is a bearer credential. The `/r#…` link is therefore a secret, and the UI says so (browser history, extensions, and a pasted link leak it). If payer-only claims matter later, require a fresh signature from `tx.from`.

### Sealing and keys

- A product's K or URL is sealed with the Worker's X25519 public key (returned with its kid by `GET /api/shop-key`) and put in the token.
- **AAD = `"donut-shop/v1" || creatorAddr || productId || kid`. Required.** Without this binding, anyone could copy the sealed data from someone else's embed, put it in the cheapest shop token signed by their own EOA, pay their own burn address, and extract the contents. Since the payment goes to themselves, it is effectively free. The design review found this hole.
- Where keys live:
  - Creator's EOA: used only to sign the token. The seed and viewKey never leave the creator's browser.
  - Buyer: keeps the throwaway zERC20 key and the salt in their own IndexedDB.
  - Worker: holds only `SHOP_SEAL_SK_<kid>` (old versions kept for decryption) and the per-chain RPC URLs.
  - We hold no one's viewKey, posKey, or API key. zERC20 does escrow each registration's storage view seed to its auditor (storage-sdk viewKey.ts:72-90, `openEscrow` at viewKey.ts:128-154), so an authorized auditor can read deposit records, salts included. State this alongside the other zERC20 trust assumptions.
- If any `SHOP_SEAL_SK_<kid>` leaks, the K or URL in every public token sealed with that kid can be opened. Version keys with kid and prepare a rotation procedure. With the encrypted-file mode, only the key leaks, not the hosting location.

### Running wasm in the Worker

`burnAddressOf` lives in the wallet-core wasm, but the SDK's `initCore` (core.ts:10-20) fails on workerd. Vendor the wasm-bindgen glue and the `.wasm` (about 340KB gzipped) from SDK 0.9.1, and load a statically imported `CompiledWasm` with `initSync`. The glue is outside the package.json exports, so copy it again on every SDK upgrade.

## Keys (creator)

- The connected EOA becomes the zERC20 account as is. `seedFromSignature(walletClient)` creates the seed, and the fingerprint is saved in localStorage. The seed and the signature it comes from never leave the device.
- An X25519 message key is derived from the seed with HKDF (`deriveMsgKey`, `src/shared/seal.ts`). The public key goes in the token.
- The draft and the last created token are saved only in the creator's browser (localStorage).

## token (`src/shared/profile.ts`)

- The link is `/p#<token>`. `token = base64url(payload ‖ 64-byte compact signature)` (EIP-2098), packed as bytes so links stay short: about 120 characters with no name, 230 with a name, an English bio, messages and four tokens. Japanese text costs 4 characters a character, so a long Japanese bio still makes a long link.
- payload: version (1 byte), flags (name, bio, avatar, message key), address (20), token count, then per token a LEB128 chainId and a 1-byte symbol code (`1` zUSDC, `2` zJPYC, `3` zETH, `4` zBNB, `5` zPOL, append only; `0` spells the symbol out), the message key (32, if flagged), and name, bio and avatar URL without `https://` (LEB128 length + UTF-8, if flagged). An unknown code or version reads as "from a newer version"; trailing or missing bytes as malformed.
- The creator's EOA signs `donut: my page\n<base64url(payload)>` with `personal_sign`. The page and the Worker recover the signer and reject any token whose address does not match. This prevents tampering in transit that swaps the message key or accepted tokens.
- The fragment after `#` is not sent to the server, so the operator does not even know "whose page was opened".
- Editing creates a new token. Old links stay valid and show the content as of signing.
- The display name is only self-declared, so the page always shows the signer's address, with the zERC20 ID on hover (against impersonation).
- There are no handles (first-come short names). Lookup by ENS name is future work.

| Field | Content | Status |
| --- | --- | --- |
| version, flags, address, tokens, message key, name, bio, avatar | As above | Implemented. No amount presets ([Tip amounts](#tip-amounts)) |
| `pk` | Creator's zERC20 public key (from `lookupRecipient`). Used by the Worker for `burnAddressOf` | Added for Shop, as a new flag |
| `s` | Product array: `{id, title, price, token, release: "confirmed" \| "approved", mode: "enc" \| "url", url?, sealed, kid}` | Added for Shop |
| `exp` | Expiry (optional). Since the system is stateless, this is the only way to expire tokens with old prices | Added for Shop |

Tokens are accepted only up to 2200 characters (`MAX_TOKEN_LENGTH`, same in w.js), just above the longest valid profile. Each product carries sealed data, so a few products reach the limit. If a token exceeds it, split products across tokens or revisit the limit.

## Tip amounts

The tip form picks a count of donuts, as Buy Me a Coffee picks coffees, and also takes a free amount.

- **Stablecoins only.** A tip is a donation, so a new link takes only zUSDC and zJPYC (`ACCEPTED_SYMBOLS` in `src/client/lib/zerc20.ts`), on any chain the network has them. A donut then means the same to the tipper and the creator on the day it is sent and the day it is withdrawn. Links signed earlier with other tokens still work.

- **One price table for everyone.** `1 🍩` has one fixed price per asset, defined by the app, not by the creator. 2 USDC and 300 JPYC (`src/client/lib/donuts.ts`). The choices are `×1` `×3` `×5`, then "Other" for a free amount in the asset's units.
- **Why the creator cannot set amounts.** Per-creator presets are a fingerprint. If one creator's presets are 7 and 15, every wrap of 7 or 15 points to them, which breaks promise 2. The same table for every creator makes a chosen amount say nothing about the recipient. Old presets were also in raw token units shared across assets, so `1, 3, 5, 10` meant 10 ETH on one token and 1 yen on another.
- **Free amount.** Allowed, with the warning that an unusual amount is easier to match on chain. The form shows the donut count it equals when it is a whole number.
- The table lives in the app, keyed by the paying symbol (the same price on every chain), and changes with a release. A token the table does not list shows only the free amount.
- Removed: the token's `m` field, the widget's `amounts` attribute, and the preset inputs in the builder.

## Wallets

Creators can use a browser wallet or a passkey, on desktop or phone. Both paths sign links and open the dashboard. Tippers pay from a browser wallet, or from a phone wallet over WalletConnect (2026-12-04, see below). Tipper passkey payments (path B) remain planned.

| | Desktop: browser wallet | Passkey wallet on donut |
| --- | --- | --- |
| Library | wagmi (injected wallets found by EIP-6963) | `@zerc20/wallet-sdk` with a passkey, no external wallet |
| Creator's account | The wallet's EOA. Seed from `seedFromSignature` | `accountKey(seed)`, a local account derived from the seed (seed.ts:25-32). The seed is fetched from storage using PRF, or the PRF output for a new account. `OpenOptions.seed` is a function, so withdrawals ask for the same passkey in the click that needs it |
| Creator signs the token with | The wallet (`personal_sign`) | The local account. Same token format, so the page cannot tell them apart |
| Tipper pays by | Path A: approve and wrap from the EOA. Payer and amount public | Path B: `send({ to: accountId(creator) })` from a zERC20 balance (wallet.ts:1680-1705). Payer, recipient, and amount all hidden. A relayer sends it, so no gas |
| Tipper funds by | Their own wallet | `depositAddress(token)` (wallet.ts:1456-1499): send the underlying asset from an exchange or another wallet, no gas, less the relayer's fee. Spendable after screening and a proved root (10 to 20 minutes) |
| Another device | Same wallet, same signature | The synced passkey finds the seed (`storePasskeySeed` / `fetchPasskeySeed`, storage-sdk passkey.ts) |

What this changes:

- **Phone tips are the most private path, but not instant.** A first-time phone tipper funds the passkey wallet, waits 10 to 20 minutes, then tips. Repeat supporters tip at once. The UI says so up front, so nobody funds expecting an instant tip.
- **Path B has no calldata.** The relayer sends the transaction, so a message cannot ride in a tail. It has to ride in storage with the note, which moves decision 2 toward the storage record.
- **The prover runs in the phone's browser.** `send` proves a JoinSplit locally (`preloadProver`). Speed and memory on mid-range phones are unknown (spike 9).
- **Passkeys without PRF do not work.** Some providers return no PRF output (for example passkeys stored in Bitwarden), and some devices return it only on a second authentication after creation. Check right after creating the passkey and say plainly when it cannot be used.
- **Tippers rarely fund a new passkey wallet.** Someone without a wallet has no USDC or JPYC, and card onramps (KYC, minimums, fees) cost more than a donut. So Path B waits, and tippers on a phone pay from the wallet app they already have: the tip page (`/p`) offers WalletConnect (wagmi's `walletConnect` connector, QR or deep link) next to browser wallets. Only WalletConnect, not Reown AppKit's social or email logins. The compact embed keeps handing off to `/p`, because the QR dialog needs the whole window. The Reown Cloud project ID is in `eth.ts` (public; Reown serves it only on the domains allowed there), and `VITE_WC_PROJECT_ID` overrides it. Creators keep the browser wallet or passkey choice.
- **Creator passkeys.** Donut implements WebAuthn with PRF and a discoverable credential. The Sign step offers both "Sign with passkey" (an existing one) and "New passkey". Creation retries authentication once when the provider returns no PRF output. The fixed salt is `donut/wallet/prf/v1`. Seeds and private keys stay in memory; only the SDK's encrypted wallet state is persisted locally. Storage SDK `fetchPasskeySeed` / `storePasskeySeed` let the synced passkey find the same seed on another device. Storage errors stop opening rather than creating a different account. Passkey withdrawals require a destination address; browser-wallet withdrawals still default to that wallet's address.
- **Recovery phrase.** A passkey account is bound to this site's domain: if the site stops serving it, the passkey can no longer open the account, and whoever later controls the domain could ask for it. So the seed is also shown as its 24 BIP-39 words, the zERC20 SDK's own convention (`accountKey` derives the public account from them at m/44'/60'/0'/0/0). The dashboard shows them after asking the passkey again, and the Sign step points a new passkey creator there. "Use recovery phrase" on the dashboard opens the account from the words without the passkey. Any wallet given the words opens the same public account; whether zERC20's own app takes them as a restore is not checked yet.
- **RP isolation and zERC20 compatibility.** The RP ID is `location.hostname`, so `donut-test.0x7.sh` and `donut.0x7.sh` have separate passkeys and accounts. Matching zERC20's PRF salt alone cannot share an account: a passkey for `wallet.zerc20.io` cannot be used from donut. A shared account needs the zERC20 team to publish `https://wallet.zerc20.io/.well-known/webauthn` with donut in its related origins (currently 404), and coordination of the RP ID, PRF salt and seed convention. Donut currently uses its own RP ID.

## Payment paths

| Path | What the payer needs | Hidden | Public | Status |
| --- | --- | --- | --- | --- |
| A. Deposit from a regular wallet | MetaMask etc. + USDC/JPYC/ETH | Recipient | Sender and amount | **Implemented** (Tip). Shop uses this too |
| B. Private send from a zERC20 balance | The passkey wallet on donut ([Wallets](#wallets)) | Sender, recipient, amount | Nothing | Not implemented. The phone path |
| C. Transfer from an exchange etc. (deposit address) | Only a way to send funds | Recipient | Sender and amount | Not implemented. Not usable for Shop (the buyer cannot run the SDK and cannot get the salt) |

### Path A flow

1. When the page opens, a per-browser throwaway zERC20 account (`tipper:key`, stored in IndexedDB) is opened with `Wallet.open({ account })`. It needs no funds or gas, and registration takes only a signature (confirmed on testnet).
2. Call `depositTransactions({ token, amount, to: accountId(creator) })`. It creates a new burn address from the public key the recipient registered (2^16 hash PoW, about 8 seconds) and writes a deposit record addressed to the recipient to storage. It returns `[approve, wrap]` for ERC20, or `[wrap]` for native ETH (with value, wallet.ts:1403-1409).
3. The payer's own wallet sends these txs. It only asks for tx approval. No signature for a seed is needed.
4. The recipient receives it as a deposit by running `wallet.sync()` on the dashboard. It becomes spendable after ASP screening and root finalization (10 to 20 minutes).

The throwaway account is reused per browser (creating one per tip hits the storage registration rate limit).

## calldata tail (messages and tag)

This is appended after wrap (`wrap(uint256,address)`, 68 bytes). Solidity ignores data after the arguments. An `eth_call` on testnet confirmed that adding 200 bytes still works (gas about +3,300). The tail can be up to 32 + 72 + 512 = 616 bytes, so a spike will confirm that the maximum length also works (gas expected about +10,000).

| Type | After the 68 bytes | Status |
| --- | --- | --- |
| Tip | Random 32 bytes + sealed message `{t, f}` | Sealed message implemented. Random prefix **to be added** (so it cannot be told apart from a Shop tag) |
| Shop | tag 32 bytes + sealed memo `{kind: "shop", p: productId, t?, f?}` | Planned |

- Sealing is a sealed box (ephemeral X25519 ‖ nonce ‖ XChaCha20-Poly1305) with no marker. The plaintext gets a 2-byte length and is padded to 128, 256, or 512 bytes. The limit is 510 bytes of UTF-8 for the whole JSON (about 165 Japanese characters of body without a name; a Shop memo is shorter by the size of `kind` and `p`). Text is never cut in the middle of a character.
- The creator's dashboard fetches the txs of its own deposits (`wallet.activity()`) and decrypts the tail. Today it opens everything from byte 68 onward as the sealed message (`readMessages` in `src/client/lib/zerc20.ts`). The message key is public, so anyone can seal a memo claiming `kind: "shop"`: the dashboard marks a deposit as a sale only when it recomputes the tag from the salt it holds, never from the memo. Once the random prefix and the Shop tag are in, it will decrypt from byte 100 onward and show "tip (with message)" and "sale (with product name)" separately (planned). Only the creator knows which deposits are theirs, so there is no need to trial-decrypt everything. The amount is read from the tx, so it is not self-reported by the sender.
- What we lose: messages cannot be deleted, there is no forward secrecy (if the key leaks, past messages can be read too), and wraps with a tail are distinguishable (one can tell it is "something from donut.0x7.sh", but not who it is for).
- What we gain: the operator does not know "who a message is for". No storage is needed either.

## Widget (`w.js`): Web Components combined with an iframe

| | Where it renders | Reason |
| --- | --- | --- |
| Button (`<donut-button>`, `<donut-buy>`) | Shadow DOM in the host page | Color, size, icon, and text are freely customizable, can be overridden with `::part` and CSS variables, and it is light |
| Payment form (dialog and `<donut-widget>` contents) | donut.0x7.sh iframe | Keeps the host page's JS (ads, XSS) away from the wallet, SDK, keys, and destination. The wallet's approval screen shows the tip domain. The host page does not have to load the SDK and wasm (about 1.5MB) |

The reason not to make everything Web Components: the host page could not be stopped from rewriting the destination or reading the per-browser throwaway key.

**Attributes**

| Element | Attributes |
| --- | --- |
| `<donut-button>` | `profile` (token; a link with `/p#` can also be pasted as is) `label` (default `Buy me a donut!`) `icon` (donut (default, 🍩), heart, coffee, zap, star, gift, sparkles, lock, none, an emoji, or an https image) `color` `text-color` (if omitted, black or white is picked automatically from the background color) `size` (sm, md, lg, xl) `radius` (px or `pill`) `variant` (solid, outline, ghost) `floating` (no value for bottom right, `left` for bottom left) `open` (with `tab`, opens in a tab even on sites whose CSP blocks frames) `token` |
| `<donut-widget>` | `profile` `color` `text-color` `radius` `token` `width` `hide-title` |
| `<donut-buy>` (planned) | `profile` `product` (product ID), plus the same look attributes as `<donut-button>` |

- **CSS**: precedence is attribute > CSS variable (`--donut-color` `--donut-text-color` `--donut-radius` `--donut-font` `--donut-shadow` `--donut-width`) > default. Parts are `button` `icon` `label` `frame` `dialog` `close`; the button's dialog is a native `<dialog>`, so its backdrop is `::part(dialog)::backdrop`.
- **Events**: the element emits a `donut` CustomEvent (bubbles, composed). `detail.type` is one of `donut:submitted`, `donut:confirmed`, `donut:failed`. The amount is not passed.
- **Input validation**: colors are accepted only if they are at most 64 characters, pass `CSS.supports('color')`, and do not contain `url(` `var(` `;` `{` `}`. The iframe side (`embedTheme.ts`) runs the same validation again.
- **Token handling**: in the iframe URL, the token goes in the fragment (`/embed?<look>#<token>`) and is not sent to the server.
- **dialog**: it renders in a separate shadow host directly under `<body>`, so ancestors with a transform do not clip it. It closes on Esc and backdrop click, locks scrolling while open, and returns focus when closed. At 480px or less it becomes a bottom sheet.
- **Script tag form**: `<script data-profile="<token>" data-mode="button">` is converted into an element. Events bubble up to `window`.

### Distribution (planned)

- Default: `https://donut.0x7.sh/w.js` (always latest, always in sync with the iframe).
- Pinned version: serve `https://donut.0x7.sh/w/<version>.js` with an SRI hash. Cache it as immutable and allow CORS for SRI.
- Mirror: jsDelivr from GitHub release tags (`cdn.jsdelivr.net/gh/<user>/tip@v<version>/dist/w.js`).
- The iframe origin is embedded at build time as `https://donut.0x7.sh`. It is not derived from the load source (`script.src`), because on a CDN the origin would become the CDN and break. Self-hosters can override it with `data-origin`.
- IPFS will be considered when serving the whole app (now almost static), not just `w.js`, over ENS and eth.limo.

## Server (Cloudflare Worker, no DB, `cloudflare.config.ts`)

| Route | Content | Status |
| --- | --- | --- |
| `GET /api/config` | network.json URL (switched with `cf build --mode mainnet` / `cf deploy --mode mainnet`) | Implemented |
| `GET /badge.svg?text=&label=` | Badge for READMEs. The text is not validated (up to whoever made the link) | Implemented |
| `GET /api/shop-key` | Public sealing key and kid | Planned |
| `POST /api/shop/claim` | Purchase verification. Returns 202 (wait) or K / URL | Planned |
| Everything else | SPA static assets | Implemented |

- env: `ZERC20_NETWORK_URL`, `SHOP_SEAL_SK_<kid>` (for Shop), per-chain RPC URLs.
- No access logs are kept (a mapping of IP to tip page would be a direct hole in anonymity). `/api/shop/claim` gets a Cloudflare rate limiting rule (configured on the Cloudflare side, not our state).

## Privacy limits (also stated in the UI)

- On paths A / C, the sender's (buyer's) address, amount, and time are public. Only the recipient is hidden.
- **At Shop claim time, our Worker (and Cloudflare) learns "this tx is a payment for creator X's product Y".** This is exactly the link zERC20 hides from everyone else, and it cannot be prevented cryptographically. Not keeping logs and being OSS mitigate it. If needed, creators will be able to deploy the verification Worker to their own Cloudflare ([Alternatives](#alternatives-if-needed)). Tips do not go through the Worker, so they are not affected.
- Amount and time leave room for inference. Tip choices are the same for every creator, so a chosen amount says nothing about the recipient. A free amount warns before sending. Shop prices are public, so odd prices become a fingerprint of a sale. We warn creators to use common amounts.
- The throwaway account is reused per browser, so storage-side metadata can link purchases and tips from the same browser.
- **A first payment from a browser to a creator is announced in public.** `registration(address)` and `get_announcements(inbox, …)` are public queries on the storage canister (storage-sdk candid.ts:97, 102), and the inbox is `addressInbox(address, notifyKey)` (formats.ts:41-42). Anyone can poll the inbox of every creator whose token is public and see a new announcement just before a wrap lands. That links the payer's EOA to the creator. Later payments from the same browser reuse the channel and are not announced. This is zERC20's model, not ours, but it weakens promise 2 for first-time supporters. Report it to zERC20, and measure the gap between announcement and wrap in spike 1.
- **Tips with a message are recognizable on chain.** Wraps without a tail look like any zERC20 deposit. Wraps with a tail (a message, or a Shop tag) are donut.0x7.sh traffic. An alternative that removes the tail for tips is to carry the message inside the deposit record in storage, which is already sealed to the recipient's channel: the record body is 88 of 228 plaintext bytes (formats.ts:274-283, wire.ts:16), and readers ignore trailing bytes. That leaves about 138 bytes for a message (about 45 Japanese characters), needs a lower-level write than `depositTransactions`, and could collide with a future zERC20 field. Decision pending ([Open decisions](#open-decisions)).
- **The operator can open every product.** Tokens are public and the Worker holds `SHOP_SEAL_SK_<kid>`, so whoever runs the Worker can unseal any K or URL, and in encrypted-file mode fetch and decrypt the file. A creator-run Worker removes this.
- Withdrawals are public. The UI warns against withdrawing directly to an exchange.
- A host page that embeds the widget sees `donut:submitted` / `donut:confirmed` timing for a known creator, which it could match with public wrap times. The badge URL sends the display name to the Worker. The creator's dashboard asks RPC providers for its own deposits' txs.
- Trust assumptions on the zERC20 side: screening (Chainalysis / ASP), auditor, enclave, relayer. See docs.zerc20.io for details.

## Risks and constraints

- **Later rejection by the ASP**: with the default "release after N confirmations", the file stays delivered even if the payment is later rejected, and the creator can only send it back via rage exit (wallet.ts:1095-1105). High-priced items can choose `approved` (10 to 20 minute wait).
- **No revocation**: there is no DB, so old tokens (old prices, withdrawn files) stay usable while their signature is valid. Mitigations are `exp`, reissuing tokens, and bulk invalidation by kid rotation (bulk invalidation breaks every embed).
- **Sharing cannot be stopped**: nothing stops someone from sharing (txHash, salt) or K. This is the same as sharing the file.
- **A claim the creator's wallet cannot see**: if a buyer pays the correct burn address without writing the storage deposit record, the Worker accepts it, but the creator's sync never learns the salt (sync.ts:244-252). The funds are not lost (the creator can spend them given the salt), but the sale does not show. The Worker cannot check the record, which is sealed to the creator. Only a custom client can do this, and it gains nothing.
- **Registration replaced after signing**: the token freezes `pk`, but the SDK pays the key in the current registration (`lookupRecipient`). If the creator re-registers, payments go to the new key and claims fail. The buyer page compares the two before asking for payment and refuses on mismatch.
- **Unsupported payments**: payments from exchanges or QR codes, the `wrapped: true` transfer path (no tag can be attached, wallet.ts:1398-1401), and 7702 / 5792 batch sending.
- `@zerc20/wallet-sdk` is AGPL-3.0, so this repository is also AGPL-3.0. `@zerc20/storage-sdk` (MIT) is added as a direct dependency.
- There is no cross-chain bridge. Coins stay on the chain where they were deposited.
- Contract accounts (Safe etc.) are not supported.

## Alternatives (if needed)

| Option | When to use |
| --- | --- |
| A verification Worker run by the creator (same OSS code) | For creators who do not want us to know "which tx pays for which product". Just put the verification Worker URL and its sealing public key in the token. The protocol is the same |
| A hook run by the creator (`Wallet.watch` with the viewKey) | When ASP approval waits, confirming that the storage note exists (ruling out griefing), or custom fulfillment are needed. The viewKey is not given to us |
| Get the salt with `runBurnsOn` | If storage refresh in the browser turns out to be slow or unstable (index.ts:27, core.ts:249-285) |
| zERC20 Checkout API | To support payments from exchanges and QR codes. Needs setup in the zERC20 wallet and an API key, and the checkout server sees every sale |
| Short-lived signed links where the Worker relays the file (`/dl`) | When neither encryption nor unlisted URLs can be used. The cost is Worker bandwidth, and the Worker sees the file and IPs |
| Fixed burn addresses (a receiveCode / PointOfSale list) | Not recommended. Every sale is publicly linked to the creator onchain |

## Open decisions

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| 1 | When Shop starts | With Tip / after Tip ships and spikes 1 to 5 pass | After. Tip alone keeps every promise; Shop adds a trusted server and most of the risk list |
| 2 | Where a tip message rides | Calldata tail (up to 510 bytes, wrap recognizable) / inside the storage deposit record (about 138 bytes, wrap indistinguishable) | Storage record, if a spike shows we can write it without forking the SDK. Otherwise keep the tail and say in the form that a message makes the tip recognizable |
| 3 | How products are carried | One profile token with `s[]` (2000-char cap fits about 4 products; adding one re-signs everything) / one signed token per product, used by `<donut-buy>` and `/p#<product token>` | One token per product. Same one signature per added product, no size cap, and an old product embed never changes when another product is added |
| 4 | Shop listing page | A page listing all products / per-product buttons and links only | Per-product only in v1. A listing needs every product token in one place, which is what decision 3 avoids |

## Next steps

**Spikes (verify first)**

1. Funded E2E on testnet: purchase (salt read-back → tagged wrap → N confirmations → claim → decrypt → sale shows on the dashboard), and a tip with a message (does the indexer detect the payment → creator decryption → withdraw).
2. Latency of storage refresh (salt read-back) in a browser iframe. Also measure incremental updates with `exportState` / `importState`. If slow, switch to `runBurnsOn`.
3. Whether the vendored wasm can be loaded with `initSync` under `@cloudflare/vite-plugin`. Unit tests with testnet values (salt `0x092b68e3…` → `0x42356f24…`) and rejection cases. Cold start time in production.
4. Whether wrap works with the calldata tail at maximum length (616 bytes). Check which logs a native ETH wrap emits (whether there is a Transfer, each Committed field), and settle the verification conditions per token type.
5. Whether the Worker can read the ASP's public bitmap and the indexer's finality (`approved` mode).
6. Measure the creator's first-time signature count in MetaMask (expected: seed 1 + registration 1 + token 1).
7. Whether a tip message can ride in the deposit record's trailing bytes (decision 2): write it through storage-sdk's lower-level plan/submit path, and confirm the creator's `refresh` returns it while the SDK's own reader still parses the record.
8. Measure the time between the inbox announcement and the wrap in spike 1, to state the first-payment linkage honestly.
9. Path B on a phone: `preloadProver` and `send` time and memory on a mid-range Android and an iPhone.
10. Coordinate related origins, RP ID and the PRF/seed convention with the zERC20 team if sharing accounts with their app is wanted.

**Implementation**

1. Turn the top page into the builder (Tip / Shop choice, customization, signing, code display).
2. Token extension (`pk`, `s`, `exp`), `<donut-buy>`, sealing (AAD, kid), and tests for the reuse attack.
3. `/api/shop-key`, `/api/shop/claim`, wasm vendoring.
4. Add a random 32-byte prefix to Tip calldata. Turn the dashboard receipt history into a list (tips and sales).
5. Build `w.js` (embed `donut.0x7.sh`, `data-origin`, `/w/<version>.js` with SRI, jsDelivr mirror).
6. Path B (private send), referrals (capped at 3%), profile lookup by ENS name, OGP images.

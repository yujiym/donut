# donut: private tips and a simple shop on zERC20

## Goal

donut accepts **tips** and **fixed-price sales** through a link or an embedded widget, as Buy Me a Coffee, tip.md, and Gumroad do. Payments use [zERC20](https://docs.zerc20.io), so **an onchain observer cannot see the recipient or the total received**.

donut follows three principles.

- **Non-custodial.** The operator holds no funds and no key that can move funds.
- **Stateless.** The server (Cloudflare Worker) has no database and stores nothing. The creator signs the profile and products and puts them in the link. Each payment transaction carries its message, encrypted.
- **Set up without visiting the zERC20 site.** The creator, tippers, and buyers never open the zERC20 site or app. A creator registers with signatures on donut.0x7.sh alone and runs no server.

The domain is `donut.0x7.sh`.

## Concept

### What it promises

donut makes two promises, both against someone who watches the chain:

1. **A creator's income cannot be added up.** Every payment lands at a fresh burn address only the creator can spend.
2. **A supporter's support cannot be pinned to a creator.** Anyone can see a tipper's wrap, but not whom it paid.

donut does not promise the following, and the UI says so:

- The payer's address, amount, and time are public (path A). Only the link to the recipient is hidden.
- Small anonymity sets break promise 2. A wrap that carries a calldata tail is recognizable as donut.0x7.sh traffic, so its recipient is one of the donut.0x7.sh creators. An unusual amount narrows it to one creator ([Privacy limits](#privacy-limits-also-stated-in-the-ui)).
- You trust the operator to serve honest code. The iframe decides where payments go, so a malicious deploy of donut.0x7.sh could redirect them. Non-custodial means we hold no funds or keys. It does not mean the served code needs no trust.

### Two trust tiers

| | Tip | Shop |
| --- | --- | --- |
| Our server on the payment path | No | Yes, the claim Worker |
| What the operator can learn | Nothing beyond what a chain observer sees | Which tx paid for which creator's product, at claim time |
| What the operator holds | Nothing | The sealing key, so it can open every product's K or URL |
| Moving parts | Token, SDK deposit, sealed message | Plus wasm in the Worker, sealing keys and rotation, tag, salt read-back, ASP checks, purchase records |

Tip is the core and ships first. Shop is a second tier with weaker guarantees and several times the moving parts. Shop starts only after spikes 1 to 5 pass, and its UI states the weaker guarantees.

## Pages

| Path | Content | Status |
| --- | --- | --- |
| `/` | Enter the name and tokens, customize the look with a live preview, sign with a wallet, then copy the link and embed code. `/#<token>` opens an existing link prefilled, so the same page edits and restyles it. Signing also sets up the creator's zERC20 account | Tip implemented. Picking **Shop** planned |
| `/dashboard` | Receipt history, balance, and withdrawal. The history lists tips and sales together, with time, amount, token, chain, message, product, and status (screening, settling, or spendable) | List view planned. Today: balance, messages, and withdrawal |
| `/p#<token>` | Standalone tip and purchase page (link-based receiving) | Tips implemented, purchases planned |
| `/embed?<look>#<token>` | Contents of the widget iframe | Tips implemented |
| `/widget#<token>` | Redirects to `/#<token>` (the builder moved to `/`) | Implemented |
| `/r#<purchase record>` | Page where a buyer downloads again later | Planned |

## Setup

### Tip widget

A creator's first setup takes 3 signatures, or 2 if the creator is already registered with zERC20. It needs no tx, gas, server, or visit to the zERC20 site.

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

1. On the top page, the creator picks "Tip" and sets the name, icon, color, text, and accepted tokens. The creator does not set amounts ([Tip amounts](#tip-amounts)). No wallet is needed up to here, and the button preview shows a testnet demo link. Nothing is saved. After signing, the address bar holds `/#<token>`, so a bookmark brings the page back for editing.
2. "Enable receiving" connects the wallet. The wallet asks only to approve the connection, with no signature. Contract accounts are not supported, but EOAs delegated with 7702 are (wallet.ts:437-439).
3. **Signature 1.** `seedFromSignature` creates the seed, and donut derives the message key from it too. The seed never leaves the device.
4. **Signature 2, first time only.** `Wallet.open` registers the creator as a payee in zERC20 storage (wallet.ts:405-406, 437-449).
5. **Signature 3.** The creator signs the profile token. To add a Shop later, the creator adds the product field to the same token and signs it again.
6. The creator copies the embed code and pastes it: `<donut-button>` or `<donut-widget>`, the link, the README badge, or the iframe.

### Shop widget

Shop takes the same number of signatures as Tip. If Tip is already set up, Shop adds only one signature, on the token. The sealing AAD includes the creator's address, so the creator connects the wallet before sealing.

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

A creator delivers the file in one of two ways.

| Mode | Creator's work | What the Worker sees |
| --- | --- | --- |
| **Recommended: encrypt in the browser** | The dashboard encrypts the file with a random key K. The creator hosts the ciphertext (.enc) publicly anywhere, for example on R2, S3, or a GitHub Release, and pastes its URL | Only key K. Neither the file contents nor the download pass through the Worker |
| **Simple: unlisted URL** | Paste an unlisted URL, such as a secret link on Dropbox or Drive | The URL |

In both modes, the builder seals K or the URL to the Worker's public key, and **the AAD binds it to the creator and the product** ([Sealing and keys](#sealing-and-keys)).

## Purchase flow (Shop)

The buyer connects a wallet and approves 2 txs, or 1 for ETH. The buyer signs no message.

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
3. The iframe calls `depositTransactions({ token, amount: price, to: accountId(creator) })` with a throwaway zERC20 account. The SDK finds a new burn address for the creator and writes a deposit record to storage (storage-sdk `kind: 'deposit'`, not a note). The record contains the salt (`burnSalt`). The SDK then returns the txs (wallet.ts:1428-1447). The call takes about 8 to 10 seconds.
4. **Read the salt back.** The Wallet object discards the salt (sync.ts:166, 185-201), but storage keeps it. The iframe converts the throwaway account's `viewKey()` (wallet.ts:397-399) into a storage-sdk ViewKey and reads the record it wrote (direction `outgoing`, kind `deposit`) with `refresh(client, view, emptyState(...))`. It takes the `burnSalt` that matches the wrap receiver (storage-sdk formats.ts:161-172). Before sending, the iframe saves the purchase record (salt, product, burn address) in IndexedDB and in a `/r#…` link. It adds the txHash after it sends the wrap. With that record, the buyer can download again later.
5. The iframe appends the 32-byte tag and the sealed memo to the end of the wrap calldata. The buyer's wallet sends approve and wrap one at a time, with no batch sending.
6. The iframe waits for the required number of confirmations (N), then sends the claim to the Worker.
7. The iframe uses the K or URL that the Worker returns to fetch the file, and decrypts the file in the browser.

## Purchase verification (stateless)

### Verifying a claim

The Worker checks a `POST /api/shop/claim {token, productId, chainId, txHash, salt}` request, cheapest checks first.

1. **token.** The Worker recovers the signer from personal_sign and confirms that it matches the address in the token. If `exp` is set, the Worker compares it with the payment block's timestamp, not the claim time. A buyer who paid before expiry can then still claim during confirmations, during screening, or in a later re-download. The productId must be in the product field, and the chainId and token (currency) must match the product. The zERC20 token, ledger, and RPC addresses come only from the Worker's own network.json. The Worker uses no values from the request for them.
2. **burn address.** The Worker computes `B = burnAddressOf(chainId, token.pk, salt)` in wasm. A wrong chain, a wrong pk, or a salt without PoW yields `undefined`, and the Worker rejects the claim. Only the creator's key can spend B, so a buyer cannot pass by paying themselves. The creator's wallet recognizes a payment under the same condition (sync.ts:244-252).
3. **tx and receipt** (`eth_getTransactionByHash` and `eth_getTransactionReceipt`). The Worker confirms all of the following.
   - The status is success.
   - `tx.to` is the zERC20 token.address for that token (the wrap target, wallet.ts:1770-1771).
   - The input selector is `wrap(uint256,address)`, receiver == B, and amount >= price.
   - The receipt has a `Committed` log from the ledger (`log.address == ledger`) with `fields[0] = 0xddf252ad<<32 | tokenId`, `fields[2] = B`, and `fields[3] >= price` (sync.ts:677-692). For ERC20, the Worker also confirms `Transfer(to=B, value>=price)` with `log.address == token.address`. Any contract can emit a fake Transfer, so the Worker always checks the emitter.
   - The tx has at least N confirmations on that chain.
4. **tag.** The Worker confirms that `input[68:100] == keccak256("donut-shop/v1" || chainId || creatorAddr || offerDigest || salt)`. `offerDigest` is the hash of the canonical signed product (id, asset, price, release, sealed payload, kid). If the tag bound only the productId, a payment for an earlier version of the offer would unlock a revised one with a new file or release rule. A tx has only one input, so one payment releases only one product. Tips, other products, other creators, and other chains fail this check. Txs batched with 7702 or EIP-5792 have a different `tx.to`, so the Worker rejects them (fail-closed).
5. **Release timing.** If the product is set to `approved`, the Worker confirms two things. First, the commitment's index is below the ASP's decided count and has its approval bit set (sync.ts:697-712, servers.ts:143-167). Second, a proved root accepted on chain covers it (the SDK spends only below that root, spend.ts:163-170). Approval alone does not make a payment spendable. If the payment is not there yet, the Worker returns `202 {retryAfter}`. A decided rejection returns a terminal `403`, which the buyer page explains. The only refund is the creator's rage exit.
6. **Unseal.** The Worker uses `SHOP_SEAL_SK_<kid>` (kid takes the form `v1`, `v2`, …) and the AAD to extract K or the URL, and returns it with `Cache-Control: no-store`.

We tested verification with `burnAddressOf` on testnet. The iframe can read the salt back from the buyer's storage, and the computed B matches the actual wrap receiver. Another chain, another pk, and salts without PoW (200/200) are all rejected. 1000 verifications finish in about 70ms.

### Why third parties cannot reuse a payment

- The SDK finds the salt by PoW from a random number on the order of 2^253 (core.ts:69-76). Only the buyer, the creator, and the Worker that received the claim know it, so a third party who watches the chain cannot reuse the txHash.
- The Worker treats a repeat claim by the same buyer as a re-download. The Worker is stateless, so it does not block repeats.
- The claim has no payer authentication. `(txHash, salt)` plus the public token is a bearer credential. The `/r#…` link is therefore a secret, and the UI says so, because browser history, extensions, and a pasted link leak it. If payer-only claims matter later, require a fresh signature from `tx.from`.

### Sealing and keys

- The builder seals a product's K or URL to the Worker's X25519 public key and puts the result in the token. `GET /api/shop-key` returns that public key with its kid.
- **AAD = `"donut-shop/v1" || creatorAddr || productId || kid`. Required.** Without this binding, anyone could copy the sealed data from someone else's embed and put it in the cheapest shop token, signed by their own EOA. They would then pay their own burn address and extract the contents. The payment goes to themselves, so the contents are effectively free. The design review found this hole.
- Each party holds these keys:
  - The creator's EOA only signs the token. The seed and viewKey never leave the creator's browser.
  - The buyer keeps the throwaway zERC20 key and the salt in their own IndexedDB.
  - The Worker holds only `SHOP_SEAL_SK_<kid>` (with old versions kept for decryption) and the per-chain RPC URLs.
  - We hold no one's viewKey, posKey, or API key. zERC20 does escrow each registration's storage view seed to its auditor (storage-sdk viewKey.ts:72-90, `openEscrow` at viewKey.ts:128-154), so an authorized auditor can read deposit records, salts included. State this escrow alongside the other zERC20 trust assumptions.
- If any `SHOP_SEAL_SK_<kid>` leaks, anyone can open the K or URL in every public token sealed with that kid. Version keys by kid and prepare a rotation procedure. In the encrypted-file mode, only the key leaks, not the hosting location.

### Running wasm in the Worker

`burnAddressOf` is in the wallet-core wasm, but the SDK's `initCore` (core.ts:10-20) fails on workerd. Vendor the wasm-bindgen glue and the `.wasm` (about 340KB gzipped) from SDK 0.9.1, and load a statically imported `CompiledWasm` with `initSync`. The glue is outside the package.json exports, so copy it again on every SDK upgrade.

## Keys (creator)

- The connected EOA is the zERC20 account. `seedFromSignature(walletClient)` creates the seed, and donut saves its fingerprint in localStorage. The seed and the signature it comes from never leave the device.
- donut derives an X25519 message key from the seed with HKDF (`deriveMsgKey`, `src/shared/seal.ts`). The public key goes in the token.
- donut saves the draft and the last created token only in the creator's browser (localStorage).

## token (`src/shared/profile.ts`)

- The link is `/p#<token>`, where `token = base64url(payload ‖ 64-byte compact signature)` (EIP-2098). The payload is packed as bytes so links stay short: about 120 characters with no name, and 230 with a name, an English bio, messages, and four tokens. Japanese text costs 4 characters per character, so a long Japanese bio still makes a long link.
- The payload starts with the version (1 byte), the flags (name, bio, avatar, message key), the address (20), and the token count. Each token follows as a LEB128 chainId and a 1-byte symbol code: `1` zUSDC, `2` zJPYC, `3` zETH, `4` zBNB, `5` zPOL. The codes are append-only, and `0` spells the symbol out. Then come the message key (32, if flagged) and the name, bio, and avatar URL without `https://` (each a LEB128 length plus UTF-8, if flagged). An unknown code or version reads as "from a newer version". Trailing or missing bytes read as malformed.
- The creator's EOA signs `donut: my page\n<base64url(payload)>` with `personal_sign`. The page and the Worker recover the signer and reject any token whose address does not match. That check stops anyone in transit from swapping the message key or the accepted tokens.
- The browser does not send the fragment after `#` to the server, so the operator does not even know whose page was opened.
- An edit creates a new token. Old links stay valid and show the content as it was at signing.
- Anyone can claim any display name, so the page always shows the signer's address, with the zERC20 ID on hover, to guard against impersonation.
- There are no handles (first-come short names). Lookup by ENS name is future work.

| Field | Content | Status |
| --- | --- | --- |
| version, flags, address, tokens, message key, name, bio, avatar | As above | Implemented. No amount presets ([Tip amounts](#tip-amounts)) |
| `pk` | Creator's zERC20 public key (from `lookupRecipient`). The Worker uses it for `burnAddressOf` | Added for Shop, as a new flag |
| `s` | Product array: `{id, title, price, token, release: "confirmed" \| "approved", mode: "enc" \| "url", url?, sealed, kid}` | Added for Shop |
| `exp` | Optional expiry. The system is stateless, so `exp` is the only way to expire tokens with old prices | Added for Shop |

donut accepts tokens only up to 2200 characters (`MAX_TOKEN_LENGTH`, the same in w.js), just above the longest valid profile. Each product carries sealed data, so a few products reach the limit. If a token exceeds it, split products across tokens or revisit the limit.

## Tip amounts

The tipper picks a count of donuts, as on Buy Me a Coffee a supporter picks coffees, or enters a free amount.

- **Stablecoins only.** A tip is a donation, so a new link takes only zUSDC and zJPYC (`ACCEPTED_SYMBOLS` in `src/client/lib/zerc20.ts`), on any chain the network has them. A donut then means the same to the tipper and the creator on the day it is sent and the day it is withdrawn. Links signed earlier with other tokens still work.
- **One price table for everyone.** `1 🍩` has one fixed price per asset, set by the app, not by the creator: 2 USDC and 300 JPYC (`src/client/lib/donuts.ts`). The choices are `×1`, `×3`, and `×5`, then **Other** for a free amount in the asset's units.
- **Why the creator cannot set amounts.** Per-creator presets are a fingerprint. If one creator's presets are 7 and 15, every wrap of 7 or 15 points to them, which breaks promise 2. The same table for every creator makes a chosen amount say nothing about the recipient. Old presets were also in raw token units shared across assets, so `1, 3, 5, 10` meant 10 ETH on one token and 1 yen on another.
- **Free amount.** The form allows it and warns that an unusual amount is easier to match on chain. When the amount equals a whole number of donuts, the form shows that count.
- The app keeps the table, keyed by the paying symbol (the same price on every chain), and changes it with a release. For a token the table does not list, the form shows only the free amount.
- The change removed the token's `m` field, the widget's `amounts` attribute, and the preset inputs in the builder.

## Wallets

Creators can use a browser wallet or a passkey, on desktop or phone. Both paths sign links and open the dashboard. Tippers pay from a browser wallet, or from a phone wallet over WalletConnect (added 2026-12-04, see below). Tipper passkey payments (path B) remain planned.

| | Desktop: browser wallet | Passkey wallet on donut |
| --- | --- | --- |
| Library | wagmi (injected wallets found by EIP-6963) | `@zerc20/wallet-sdk` with a passkey, no external wallet |
| Creator's account | The wallet's EOA. Seed from `seedFromSignature` | `accountKey(seed)`, a local account derived from the seed (seed.ts:25-32). For an existing account, donut fetches the seed from storage with PRF. For a new account, the seed is the PRF output. `OpenOptions.seed` is a function, so a withdrawal asks for the same passkey in the click that needs it |
| Creator signs the token with | The wallet (`personal_sign`) | The local account. The token format is the same, so the page cannot tell them apart |
| Tipper pays by | Path A: approve and wrap from the EOA. The payer and the amount are public | Path B: `send({ to: accountId(creator) })` from a zERC20 balance (wallet.ts:1680-1705). The payer, the recipient, and the amount are all hidden. A relayer sends it, so the tipper pays no gas |
| Tipper funds by | Their own wallet | `depositAddress(token)` (wallet.ts:1456-1499). The tipper sends the underlying asset from an exchange or another wallet, with no gas, less the relayer's fee. The funds are spendable after screening and a proved root (10 to 20 minutes) |
| Another device | Same wallet, same signature | The synced passkey finds the seed (`storePasskeySeed` and `fetchPasskeySeed`, storage-sdk passkey.ts) |

The passkey wallet changes these things:

- **Phone tips are the most private path, but not instant.** A first-time phone tipper funds the passkey wallet, waits 10 to 20 minutes, then tips. Repeat supporters tip at once. The UI says so up front, so nobody funds expecting an instant tip.
- **Path B has no calldata.** The relayer sends the transaction, so a message cannot go in a tail. It has to go in storage with the note. That pushes decision 2 toward the storage record.
- **The prover runs in the phone's browser.** `send` proves a JoinSplit locally (`preloadProver`). Its speed and memory use on mid-range phones are unknown (spike 9).
- **Passkeys without PRF do not work.** Some providers return no PRF output (for example, passkeys stored in Bitwarden), and some devices return it only on a second authentication after creation. Check for PRF right after creating the passkey, and say plainly when the passkey cannot be used.
- **Tippers rarely fund a new passkey wallet.** Someone without a wallet has no USDC or JPYC, and card onramps (KYC, minimums, fees) cost more than a donut. So Path B waits, and tippers on a phone pay from the wallet app they already have. The tip page (`/p`) offers WalletConnect (wagmi's `walletConnect` connector, by QR code or deep link) next to browser wallets. It offers only WalletConnect, not Reown AppKit's social or email logins. The compact embed still hands off to `/p`, because the QR dialog needs the whole window. The Reown Cloud project ID is in `eth.ts`. The ID is public, and Reown serves it only on the domains allowed there. `VITE_WC_PROJECT_ID` overrides it. Creators keep the choice of browser wallet or passkey.
- **Creator passkeys.** donut implements WebAuthn with PRF and a discoverable credential. The Sign step offers **Sign with passkey** for an existing passkey, and **New passkey**. When the provider returns no PRF output, creation retries authentication once. The fixed salt is `donut/wallet/prf/v1`. Seeds and private keys stay in memory, and donut persists only the SDK's encrypted wallet state locally. The storage SDK's `fetchPasskeySeed` and `storePasskeySeed` let the synced passkey find the same seed on another device. A storage error stops the open instead of creating a different account. Passkey withdrawals require a destination address. Browser-wallet withdrawals still default to that wallet's address.
- **Recovery phrase.** A passkey account is bound to this site's domain. If the site stops serving it, the passkey can no longer open the account, and whoever later controls the domain could ask for the passkey. So donut also shows the seed as its 24 BIP-39 words, the zERC20 SDK's own convention (`accountKey` derives the public account from them at m/44'/60'/0'/0/0). The dashboard shows the words after it asks for the passkey again, and the Sign step points a new passkey creator there. **Use recovery phrase** on the dashboard opens the account from the words without the passkey. Any wallet given the words opens the same public account. We have not checked whether zERC20's own app accepts them as a restore.
- **RP isolation and zERC20 compatibility.** The RP ID is `location.hostname`, so `donut-test.0x7.sh` and `donut.0x7.sh` have separate passkeys and accounts. Matching zERC20's PRF salt alone cannot share an account, because a passkey for `wallet.zerc20.io` does not work from donut. A shared account needs two things from the zERC20 team. They must publish `https://wallet.zerc20.io/.well-known/webauthn` with donut in its related origins (it returns 404 today), and agree with us on the RP ID, the PRF salt, and the seed convention. donut uses its own RP ID today.

## Payment paths

| Path | What the payer needs | Hidden | Public | Status |
| --- | --- | --- | --- | --- |
| A. Deposit from a regular wallet | A wallet such as MetaMask, plus USDC, JPYC, or ETH | Recipient | Sender and amount | **Implemented** (Tip). Shop uses this path too |
| B. Private send from a zERC20 balance | The passkey wallet on donut ([Wallets](#wallets)) | Sender, recipient, amount | Nothing | Not implemented. The phone path |
| C. Transfer to a deposit address, for example from an exchange | Only a way to send funds | Recipient | Sender and amount | Not implemented. Not usable for Shop, because the buyer cannot run the SDK and cannot get the salt |

### Path A flow

1. When the tip page opens, it opens a per-browser throwaway zERC20 account (`tipper:key`, stored in IndexedDB) with `Wallet.open({ account })`. The account needs no funds or gas, and registration takes only a signature (confirmed on testnet).
2. The page calls `depositTransactions({ token, amount, to: accountId(creator) })`. The call creates a new burn address from the public key the recipient registered (2^16 hash PoW, about 8 seconds), and writes a deposit record addressed to the recipient to storage. It returns `[approve, wrap]` for ERC20, or `[wrap]` with a value for native ETH (wallet.ts:1403-1409).
3. The payer's own wallet sends these txs. It asks only to approve each tx, not to sign for a seed.
4. The recipient receives the tip as a deposit when the dashboard runs `wallet.sync()`. The tip becomes spendable after ASP screening and root finalization (10 to 20 minutes).

Each browser reuses its throwaway account, because creating one per tip hits the storage registration rate limit.

## calldata tail (messages and tag)

donut appends the tail after the wrap arguments (`wrap(uint256,address)`, 68 bytes). Solidity ignores data after the arguments. An `eth_call` on testnet confirmed that 200 extra bytes still work (gas about +3,300). The tail can be up to 32 + 72 + 512 = 616 bytes, so a spike will confirm that the maximum length works too (expected gas about +10,000).

| Type | After the 68 bytes | Status |
| --- | --- | --- |
| Tip | Random 32 bytes + sealed message `{t, f}` | Sealed message implemented. Random prefix **not yet added**. It will make a tip indistinguishable from a Shop tag |
| Shop | tag 32 bytes + sealed memo `{kind: "shop", p: productId, t?, f?}` | Planned |

- The seal is a sealed box (ephemeral X25519 ‖ nonce ‖ XChaCha20-Poly1305) with no marker. The plaintext gets a 2-byte length and is padded to 128, 256, or 512 bytes. The whole JSON is limited to 510 bytes of UTF-8, which is about 165 Japanese characters of body without a name. A Shop memo is shorter by the size of `kind` and `p`. donut never cuts text in the middle of a character.
- The creator's dashboard fetches the txs of its own deposits (`wallet.activity()`) and decrypts the tail. Today it opens everything from byte 68 onward as the sealed message (`readMessages` in `src/client/lib/zerc20.ts`). The message key is public, so anyone can seal a memo that claims `kind: "shop"`. The dashboard marks a deposit as a sale only when it recomputes the tag from the salt it holds, never from the memo. Once the random prefix and the Shop tag are in, the dashboard will decrypt from byte 100 onward and show "tip (with message)" and "sale (with product name)" separately (planned). Only the creator knows which deposits are theirs, so the dashboard does not need to trial-decrypt everything. The dashboard reads the amount from the tx, so the sender cannot misreport it.
- The tail costs three things. Messages cannot be deleted. There is no forward secrecy, so if the key leaks, anyone with it can read past messages too. Wraps with a tail are distinguishable: anyone can tell that a wrap came from donut.0x7.sh, but not who it is for.
- In return, the operator does not know who a message is for, and donut needs no storage for messages.

## Widget (`w.js`): Web Components combined with an iframe

| | Where it renders | Reason |
| --- | --- | --- |
| Button (`<donut-button>`, `<donut-buy>`) | Shadow DOM in the host page | The host page sets the color, size, icon, and text, and can override them with `::part` and CSS variables. The button is light |
| Payment form (dialog and `<donut-widget>` contents) | donut.0x7.sh iframe | Keeps the host page's JS (ads, XSS) away from the wallet, SDK, keys, and destination. The wallet's approval screen shows the tip domain. The host page does not have to load the SDK and wasm (about 1.5MB) |

The payment form is not a Web Component, because nothing could then stop the host page from rewriting the destination or reading the per-browser throwaway key.

**Attributes**

| Element | Attributes |
| --- | --- |
| `<donut-button>` | `profile` (token; a link with `/p#` can also be pasted as is) `label` (default `Buy me a donut!`) `icon` (donut (default, 🍩), heart, coffee, zap, star, gift, sparkles, lock, none, an emoji, or an https image) `color` `text-color` (if omitted, black or white is picked automatically from the background color) `size` (sm, md, lg, xl) `radius` (px or `pill`) `variant` (solid, outline, ghost) `floating` (no value for bottom right, `left` for bottom left) `open` (with `tab`, opens in a tab even on sites whose CSP blocks frames) `token` |
| `<donut-widget>` | `profile` `color` `text-color` `radius` `token` `width` `hide-title` |
| `<donut-buy>` (planned) | `profile` `product` (product ID), plus the same look attributes as `<donut-button>` |

- **CSS.** An attribute wins over a CSS variable (`--donut-color` `--donut-text-color` `--donut-radius` `--donut-font` `--donut-shadow` `--donut-width`), and a CSS variable wins over the default. The parts are `button` `icon` `label` `frame` `dialog` `close`. The button's dialog is a native `<dialog>`, so its backdrop is `::part(dialog)::backdrop`.
- **Events.** The element emits a `donut` CustomEvent (bubbles, composed). `detail.type` is one of `donut:submitted`, `donut:confirmed`, or `donut:failed`. The event does not carry the amount.
- **Input validation.** `w.js` accepts a color only if it is at most 64 characters, passes `CSS.supports('color')`, and contains none of `url(` `var(` `;` `{` `}`. The iframe side (`embedTheme.ts`) runs the same validation again.
- **Token handling.** The iframe URL carries the token in the fragment (`/embed?<look>#<token>`), so the browser does not send it to the server.
- **dialog.** The dialog renders in a separate shadow host directly under `<body>`, so an ancestor with a transform does not clip it. It closes on Esc and on a backdrop click, locks scrolling while open, and returns focus when closed. At 480px or less it becomes a bottom sheet.
- **Script tag form.** `w.js` converts `<script data-profile="<token>" data-mode="button">` into an element. Events bubble up to `window`.

### Distribution (planned)

- The default is `https://donut.0x7.sh/w.js`, always the latest and always in sync with the iframe.
- For a pinned version, serve `https://donut.0x7.sh/w/<version>.js` with an SRI hash. Cache it as immutable and allow CORS for SRI.
- For a mirror, use jsDelivr from GitHub release tags (`cdn.jsdelivr.net/gh/<user>/tip@v<version>/dist/w.js`).
- The build embeds the iframe origin as `https://donut.0x7.sh`. `w.js` does not derive the origin from where it loaded (`script.src`), because on a CDN the origin would become the CDN and the iframe would break. Self-hosters can override it with `data-origin`.
- We will consider IPFS when we serve the whole app (now almost static), not only `w.js`, over ENS and eth.limo.

## Server (Cloudflare Worker, no DB, `cloudflare.config.ts`)

| Route | Content | Status |
| --- | --- | --- |
| `GET /api/config` | network.json URL, which `cf build --mode mainnet` and `cf deploy --mode mainnet` switch | Implemented |
| `GET /badge.svg?text=&label=` | Badge for READMEs. The Worker does not validate the text, which is up to whoever made the link | Implemented |
| `GET /api/shop-key` | Public sealing key and kid | Planned |
| `POST /api/shop/claim` | Purchase verification. Returns 202 to wait, or K or the URL | Planned |
| Everything else | SPA static assets | Implemented |

- Environment variables: `ZERC20_NETWORK_URL`, `SHOP_SEAL_SK_<kid>` (for Shop), and the per-chain RPC URLs.
- The Worker keeps no access logs, because a mapping of IP to tip page would be a direct hole in anonymity. `/api/shop/claim` gets a Cloudflare rate limiting rule, which lives in the Cloudflare configuration, not in our state.

## Privacy limits (also stated in the UI)

- On paths A and C, the sender's (buyer's) address, amount, and time are public. Only the recipient is hidden.
- **At Shop claim time, our Worker (and Cloudflare) learns "this tx is a payment for creator X's product Y".** That link is exactly what zERC20 hides from everyone else, and cryptography cannot prevent it. Keeping no logs and publishing the code as OSS reduce the risk. If needed, creators will be able to deploy the verification Worker to their own Cloudflare account ([Alternatives](#alternatives-if-needed)). Tips do not go through the Worker, so this limit does not affect them.
- Amount and time leave room for inference. Tip choices are the same for every creator, so a chosen amount says nothing about the recipient. The form warns before it sends a free amount. Shop prices are public, so an odd price becomes a fingerprint of a sale. We warn creators to use common amounts.
- Each browser reuses its throwaway account, so storage-side metadata can link purchases and tips from the same browser.
- **A first payment from a browser to a creator is announced in public.** `registration(address)` and `get_announcements(inbox, …)` are public queries on the storage canister (storage-sdk candid.ts:97, 102), and the inbox is `addressInbox(address, notifyKey)` (formats.ts:41-42). Anyone can poll the inbox of every creator whose token is public and see a new announcement just before a wrap lands. That links the payer's EOA to the creator. Later payments from the same browser reuse the channel and are not announced. The announcement is part of zERC20's model, not ours, but it weakens promise 2 for first-time supporters. Report it to zERC20, and measure the gap between announcement and wrap in spike 1.
- **Tips with a message are recognizable on chain.** Wraps without a tail look like any zERC20 deposit. Wraps with a tail (a message or a Shop tag) are donut.0x7.sh traffic. To remove the tail for tips, donut could carry the message inside the deposit record in storage, which is already sealed to the recipient's channel. The record body is 88 of 228 plaintext bytes (formats.ts:274-283, wire.ts:16), and readers ignore trailing bytes. That leaves about 138 bytes for a message (about 45 Japanese characters). This approach needs a lower-level write than `depositTransactions`, and it could collide with a future zERC20 field. The decision is pending ([Open decisions](#open-decisions)).
- **The operator can open every product.** Tokens are public and the Worker holds `SHOP_SEAL_SK_<kid>`, so whoever runs the Worker can unseal any K or URL. In encrypted-file mode, they can also fetch and decrypt the file. A creator-run Worker removes this risk.
- Withdrawals are public. The UI warns against withdrawing directly to an exchange.
- A host page that embeds the widget sees when `donut:submitted` and `donut:confirmed` fire for a known creator, and could match that timing with public wrap times. The badge URL sends the display name to the Worker. The creator's dashboard asks RPC providers for its own deposits' txs.
- zERC20 adds its own trust assumptions: screening (Chainalysis and the ASP), the auditor, the enclave, and the relayer. docs.zerc20.io describes them.

## Risks and constraints

- **Later rejection by the ASP.** With the default "release after N confirmations", the buyer keeps the file even if the ASP later rejects the payment. The creator can return the payment only via rage exit (wallet.ts:1095-1105). High-priced items can choose `approved` (a 10 to 20 minute wait).
- **No revocation.** There is no database, so old tokens (old prices, withdrawn files) stay usable while their signature is valid. The mitigations are `exp`, reissued tokens, and bulk invalidation by kid rotation, which breaks every embed.
- **Sharing cannot be stopped.** Nothing stops someone from sharing (txHash, salt) or K. That is the same as sharing the file.
- **A claim the creator's wallet cannot see.** If a buyer pays the correct burn address without writing the storage deposit record, the Worker accepts the claim, but the creator's sync never learns the salt (sync.ts:244-252). The funds are not lost, because the creator can spend them given the salt, but the sale does not show. The Worker cannot check the record, which is sealed to the creator. Only a custom client can skip the record, and it gains nothing.
- **Registration replaced after signing.** The token freezes `pk`, but the SDK pays the key in the current registration (`lookupRecipient`). If the creator re-registers, payments go to the new key and claims fail. The buyer page compares the two keys before it asks for payment, and refuses on a mismatch.
- **Unsupported payments.** These include payments from exchanges or QR codes, the `wrapped: true` transfer path (which cannot carry a tag, wallet.ts:1398-1401), and 7702 or 5792 batch sending.
- `@zerc20/wallet-sdk` is AGPL-3.0, so this repository is also AGPL-3.0. donut adds `@zerc20/storage-sdk` (MIT) as a direct dependency.
- There is no cross-chain bridge. Coins stay on the chain where they were deposited.
- Contract accounts, such as a Safe, are not supported.

## Alternatives (if needed)

| Option | When to use |
| --- | --- |
| A verification Worker run by the creator (same OSS code) | For creators who do not want us to know which tx pays for which product. The token carries that Worker's URL and its sealing public key. The protocol is the same |
| A hook run by the creator (`Wallet.watch` with the viewKey) | When the creator needs to wait for ASP approval, confirm that the storage note exists (to rule out griefing), or run custom fulfillment. We never get the viewKey |
| Get the salt with `runBurnsOn` | If storage refresh in the browser turns out to be slow or unstable (index.ts:27, core.ts:249-285) |
| zERC20 Checkout API | To support payments from exchanges and QR codes. It needs setup in the zERC20 wallet and an API key, and the checkout server sees every sale |
| Short-lived signed links where the Worker relays the file (`/dl`) | When neither encryption nor unlisted URLs work. The cost is Worker bandwidth, and the Worker sees the file and IPs |
| Fixed burn addresses (a receiveCode or PointOfSale list) | Not recommended. Every sale is publicly linked to the creator onchain |

## Open decisions

| # | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| 1 | When Shop starts | With Tip, or after Tip ships and spikes 1 to 5 pass | After. Tip alone keeps every promise. Shop adds a trusted server and most of the risk list |
| 2 | Where a tip message goes | The calldata tail (up to 510 bytes, wrap recognizable), or the storage deposit record (about 138 bytes, wrap indistinguishable) | Storage record, if a spike shows we can write it without forking the SDK. Otherwise keep the tail and say in the form that a message makes the tip recognizable |
| 3 | How products are carried | One profile token with `s[]` (the 2200-character cap fits about 4 products, and adding one re-signs everything), or one signed token per product, used by `<donut-buy>` and `/p#<product token>` | One token per product. It takes the same one signature per added product, has no size cap, and an old product embed never changes when another product is added |
| 4 | Shop listing page | A page listing all products, or per-product buttons and links only | Per-product only in v1. A listing needs every product token in one place, which decision 3 avoids |

## Next steps

**Spikes (verify first)**

1. Funded E2E on testnet. Run a purchase: salt read-back, tagged wrap, N confirmations, claim, decrypt, and the sale showing on the dashboard. Run a tip with a message, and check that the indexer detects the payment, the creator can decrypt it, and the creator can withdraw.
2. Latency of storage refresh (salt read-back) in a browser iframe. Also measure incremental updates with `exportState` and `importState`. If refresh is slow, switch to `runBurnsOn`.
3. Whether the vendored wasm loads with `initSync` under `@cloudflare/vite-plugin`. Unit tests with testnet values (salt `0x092b68e3…` gives `0x42356f24…`) and rejection cases. Cold start time in production.
4. Whether wrap works with the calldata tail at maximum length (616 bytes). Check which logs a native ETH wrap emits (whether there is a Transfer, and each Committed field), and settle the verification conditions per token type.
5. Whether the Worker can read the ASP's public bitmap and the indexer's finality (`approved` mode).
6. Measure the creator's first-time signature count in MetaMask (expected: seed 1 + registration 1 + token 1).
7. Whether a tip message can go in the deposit record's trailing bytes (decision 2). Write it through storage-sdk's lower-level plan and submit path, and confirm that the creator's `refresh` returns it while the SDK's own reader still parses the record.
8. Measure the time between the inbox announcement and the wrap in spike 1, to state the first-payment linkage honestly.
9. Path B on a phone: `preloadProver` and `send` time and memory on a mid-range Android phone and an iPhone.
10. If sharing accounts with zERC20's app is wanted, agree with the zERC20 team on related origins, the RP ID, and the PRF and seed convention.

**Implementation**

1. Turn the top page into the builder (Tip or Shop choice, customization, signing, code display).
2. Token extension (`pk`, `s`, `exp`), `<donut-buy>`, sealing (AAD, kid), and tests for the reuse attack.
3. `/api/shop-key`, `/api/shop/claim`, and wasm vendoring.
4. Add a random 32-byte prefix to Tip calldata. Turn the dashboard receipt history into a list of tips and sales.
5. Build `w.js` (embed `donut.0x7.sh`, `data-origin`, `/w/<version>.js` with SRI, and a jsDelivr mirror).
6. Path B (private send), referrals (capped at 3%), profile lookup by ENS name, and OGP images.

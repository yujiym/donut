---
name: verify-tip-send
description: Model-check donut's tip payment flow (the tip form's button, `sendTip`'s approve and wrap, the receipt waits, retries after an error) with Quint, against the promise that a tipper never pays more tips than they meant to. Use before and after any change to src/client/lib/zerc20.ts `sendTip`, src/client/components/TipForm.tsx `submit` or its retry and "Tip again" paths, how receipts are awaited, or how the SDK's `depositTransactions` is called.
---

# Verify the tip send flow

**Property.** A tipper never pays more tips than they meant to (`noDoublePay` in `formal/tipSend.qnt`).
**Harm if broken.** The tipper's wallet sends the same tip twice, to two fresh burn addresses, and the money cannot be taken back: only the creator can spend it.

The check runs on a small Quint model of the flow, not on the TypeScript. Each step of the model names the code it stands for. A pass covers that model within its bounds (below), not the whole app.

## Status: the current code breaks the property

At the sync commit, the check finds this counterexample (12 steps, exhaustive with Apalache):

1. The tipper taps Tip. `sendTip` sends the approve, then the wrap into a fresh burn address.
2. The chain is slow. `waitForTransactionReceipt` gives up after its default 180 s and throws.
3. `TipForm` shows the error and, in `finally`, enables the button again. The wrap is still pending.
4. The tipper taps Tip again, same form, same amount. `sendTip` asks `depositTransactions` again, which wraps into another fresh burn address.
5. Both wraps are mined. One tip was meant, two were paid.

This is a finding about the product, reported to the user on 2026-12-04, not fixed here. Until it is fixed, `pnpm verify:tip-send` failing with this trace is the expected result. Any other trace is new.

## Does a change touch the verified code?

Run the check when a change touches any of these (the coverage record):

| Code | What the model takes from it |
| --- | --- |
| `src/client/lib/zerc20.ts` `sendTip` | one `depositTransactions` call per attempt, then approve and wrap, each sent and its receipt awaited; a reverted receipt throws |
| `src/client/components/TipForm.tsx` `submit` | any throw ends in `setStep(null)`, an error, and `setSending(false)`: the button is enabled again with the same amount |
| `src/client/components/TipForm.tsx` thank-you card | "Tip again" returns to a fresh form, a new intended tip |
| `@zerc20/wallet-sdk` `depositTransactions` (wallet.d.ts) | "the wrap into a fresh burn address", recorded and handed to nothing else: every call pays a new address |
| `viem` `waitForTransactionReceipt` | `timeout = 180_000`: throws while the transaction can still be mined |

**Sync commit:** `b1be57a`. The model was last confirmed to describe the code above at this commit. Find what changed since with:

```sh
git log --oneline b1be57a..HEAD -- src/client/lib/zerc20.ts src/client/components/TipForm.tsx package.json
```

Move the sync commit forward only after you have read those changes and confirmed that the model still describes the code (or updated it so it does).

## Run it

From the repo root:

```sh
pnpm verify:tip-send
```

That is `quint verify formal/tipSend.qnt --invariant=noDoublePay --max-steps=12`: Apalache explores every execution up to 12 steps and at most 3 wraps. It takes about 15 s. The first run downloads Apalache 0.62.4 (needs Java; it lands in `~/.quint/`). Apalache writes traces to `_apalache-out/`, which is gitignored.

For a quick random search instead, use `pnpm exec quint run formal/tipSend.qnt --invariant=noDoublePay --max-steps=15 --max-samples=20000`.

The model with the receipt wait that never gives up, which must pass:

```sh
pnpm exec quint verify formal/tipSend.qnt --step=stepWithoutTimeout --invariant=noDoublePay --max-steps=12
```

Tools: `@informalsystems/quint` 0.35.0 (pinned in package.json), Apalache 0.62.4 and the Rust evaluator 0.8.0 (fetched by Quint).

## Reading a result

- **`[ok] No violation found`.** No execution within the bounds pays more tips than intended. Say "within 12 steps and 3 wraps", not "proven".
- **`❌ noDoublePay` with a trace.** Read the states in order: `intended` is tips meant, `wraps` the wraps broadcast, `Mined` ones are paid. Tell it as steps in the code's words, like the counterexample above.
- **Real bug or modeling error?** For each step of the trace, find the line of code it names (the comments in `tipSend.qnt` and the table above). If every step is something the code can do, it is a real bug. If a step does something the code cannot (for example a wrap that is sent twice in one attempt), the model is wrong: fix the model, and say so.

## When a change is intended

- **The code changed and the promise did not** (a refactor, a fix): change the model to describe the new code, step for step, before you rerun. Keep one awaited call as one action. Do not shape the model by what passes.
- **A fix for the finding.** Model what the fix does (for example: after a receipt timeout the form keeps waiting on the same hash, or a retry reuses the attempt's transactions instead of calling `depositTransactions` again). Then `pnpm verify:tip-send` must pass, and update the Status section.
- **The promise itself changed on purpose.** Change `noDoublePay` only with evidence that it is intended (the design doc, a commit message), and write down the old and new wording.

Never weaken `noDoublePay`, lower `MAX_WRAPS` or `--max-steps`, or delete an action just to make the check pass.

## Scope and assumptions

Covered: one tipper, one tip form, ERC20 and native tokens (the approve step is just another awaited call), wallet declines, reverted wraps, receipt timeouts, retries, "Tip again", and wraps settling in any order.

Left out, each a reason the pass is not the whole story:

- A failure after the wrap is broadcast other than the receipt wait (for example the RPC dropping between `sendTransaction` and the wait) is modeled only as the timeout path; it has the same effect.
- Two taps before the button re-renders as disabled: Preact queues re-renders with `queueMicrotask` (node_modules/preact/src/component.js `enqueueRender`), which runs before the next click event, so a tap during `sending` is not modeled.
- Several tabs or devices tipping at once, wallet-side replacement or cancellation of a pending wrap, and the tip message are out of the model.
- What happens on chain after a wrap is mined (screening, the creator's dashboard) is out of scope.

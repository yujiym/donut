---
name: verify-tip-send
description: Model-check donut's tip payment flow (the tip form's button, `sendTip`'s approve and wrap, the receipt waits, retries after an error) with Quint, against the promise that a tipper never pays more tips than they meant to. Use before and after any change to src/client/lib/zerc20.ts `sendTip`, src/client/components/TipForm.tsx `submit` or its retry and "Tip again" paths, how receipts are awaited, or how the SDK's `depositTransactions` is called.
---

# Verify the tip send flow

**Property.** A tipper never pays more tips than they meant to (`noDoublePay` in `formal/tipSend.qnt`).
**Harm if broken.** The tipper's wallet sends the same tip twice, to two fresh burn addresses, and the money cannot be taken back: only the creator can spend it.

The check runs on a small Quint model of the flow, not on the TypeScript. Each step of the model names the code it stands for. A pass covers that model within its bounds (below), not the whole app.

## Status: holds (fixed 2026-12-04)

`pnpm verify:tip-send` passes. Before the fix, it found this double payment, and `stepBeforeFix` still finds it:

1. The tipper taps Tip. `sendTip` sends the approve, then the wrap into a fresh burn address.
2. The chain is slow. `waitForTransactionReceipt` gives up after its default 180 s and throws.
3. `TipForm` showed the error and enabled the button again, while the wrap was still pending.
4. The tipper taps Tip again. `sendTip` asks `depositTransactions` again, which wraps into another fresh burn address.
5. Both wraps are mined. One tip was meant, two were paid.

The fix: a failed wait for the wrap throws `TipPending` with the wrap's hash, the form stays `busy` (every Tip button disabled) and shows "Check again", which waits on that same hash (`waitForTip`). Only a reverted wrap, which paid nothing, lets the form send again.

## Does a change touch the verified code?

Run the check when a change touches any of these (the coverage record):

| Code | What the model takes from it |
| --- | --- |
| `src/client/lib/zerc20.ts` `sendTip` | one `depositTransactions` call per attempt, then approve and wrap, each sent and its receipt awaited; a reverted receipt throws; a failed wait for the wrap throws `TipPending` |
| `src/client/lib/zerc20.ts` `TipPending`, `waitForTip` | the pending wrap's hash; waiting again on it alone, never sending |
| `src/client/components/TipForm.tsx` `submit`, `checkAgain`, `busy` | any other throw ends in an error with the button enabled again, same amount; `TipPending` sets `pending`, which keeps `busy` true until `checkAgain` sees the wrap mined (thank-you card) or reverted (error) |
| `src/client/components/TipForm.tsx` thank-you card | "Tip again" returns to a fresh form, a new intended tip |
| `@zerc20/wallet-sdk` `depositTransactions` (wallet.d.ts) | "the wrap into a fresh burn address", recorded and handed to nothing else: every call pays a new address |
| `viem` `waitForTransactionReceipt` | `timeout = 180_000`: throws while the transaction can still be mined |

**Sync commit:** `771ec6e`. The model was last confirmed to describe the code above at this commit. Find what changed since with:

```sh
git log --oneline 771ec6e..HEAD -- src/client/lib/zerc20.ts src/client/components/TipForm.tsx package.json
```

Move the sync commit forward only after you have read those changes and confirmed that the model still describes the code (or updated it so it does).

## Run it

From the repo root:

```sh
pnpm verify:tip-send
```

That is `quint verify formal/tipSend.qnt --invariant=noDoublePay --max-steps=12`: Apalache explores every execution up to 12 steps and at most 3 wraps. It takes about 15 s. The first run downloads Apalache 0.62.4 (needs Java; it lands in `~/.quint/`). Apalache writes traces to `_apalache-out/`, which is gitignored.

For a quick random search instead, use `pnpm exec quint run formal/tipSend.qnt --invariant=noDoublePay --max-steps=15 --max-samples=20000`.

**Able to fail.** The model of the code before the fix, where a timed-out wait was a plain error, must still fail with the double payment above. If it passes, the check has gone blind (a guard or bound changed): find out why before trusting a pass.

```sh
pnpm exec quint verify formal/tipSend.qnt --step=stepBeforeFix --invariant=noDoublePay --max-steps=12
```

Tools: `@informalsystems/quint` 0.35.0 (pinned in package.json), Apalache 0.62.4 and the Rust evaluator 0.8.0 (fetched by Quint).

## Reading a result

- **`[ok] No violation found`.** No execution within the bounds pays more tips than intended. Say "within 12 steps and 3 wraps", not "proven".
- **`❌ noDoublePay` with a trace.** Read the states in order: `intended` is tips meant, `wraps` the wraps broadcast, `Mined` ones are paid. Tell it as steps in the code's words, like the counterexample above.
- **Real bug or modeling error?** For each step of the trace, find the line of code it names (the comments in `tipSend.qnt` and the table above). If every step is something the code can do, it is a real bug. If a step does something the code cannot (for example a wrap that is sent twice in one attempt), the model is wrong: fix the model, and say so.

## When a change is intended

- **The code changed and the promise did not** (a refactor, a fix): change the model to describe the new code, step for step, before you rerun. Keep one awaited call as one action. Do not shape the model by what passes.
- **The promise itself changed on purpose.** Change `noDoublePay` only with evidence that it is intended (the design doc, a commit message), and write down the old and new wording.

Never weaken `noDoublePay`, lower `MAX_WRAPS` or `--max-steps`, or delete an action just to make the check pass.

## Scope and assumptions

Covered: one tipper, one tip form, ERC20 and native tokens (the approve step is just another awaited call), wallet declines, reverted wraps, receipt timeouts, retries, "Tip again", and wraps settling in any order.

Left out, each a reason the pass is not the whole story:

- A wallet that broadcasts the wrap and then throws from `sendTransaction` (no hash returned) is modeled as a decline: nothing paid. If a wallet does this, the form can send again and pay twice; the model would need a `declined` that leaves a `Pending` wrap.
- "Check again" while the wrap stays pending forever leaves the form waiting: this checks safety (no double payment), not that a tip always finishes.
- Two taps before the button re-renders as disabled: Preact queues re-renders with `queueMicrotask` (node_modules/preact/src/component.js `enqueueRender`), which runs before the next click event, so a tap during `sending` is not modeled.
- Several tabs or devices tipping at once, wallet-side replacement or cancellation of a pending wrap, and the tip message are out of the model.
- What happens on chain after a wrap is mined (screening, the creator's dashboard) is out of scope.

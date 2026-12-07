---
name: verify-tip-send
description: Model-check donut's tip payment flow with Quint (formal/tipSend.qnt) against the promise that a tipper never pays more tips than they meant to. Use when a change touches sendTip, TipPending, or waitForTip in src/client/lib/zerc20.ts, src/client/components/TipForm.tsx, or how receipts are awaited, or when formal/tipSend.sync.test.ts fails.
---

# Verify the tip send flow

**Harm if broken:** the tipper's wallet pays the same tip twice, into two fresh burn addresses only the creator can spend, and the money cannot come back. That happened before the 2026-12-04 fix: a receipt wait timed out, the form re-enabled Tip while the wrap was still pending, and a second tap paid again. `stepBeforeFix` keeps that bug in the model, and `pnpm verify:tip-send` fails if it stops being found.

`pnpm verify:tip-send` (needs Java) checks `noDoublePay` within 12 steps and 3 wraps. Say "within those bounds", not "proven".

Reading a violation: walk the trace's states (`intended`, `wraps`; `Mined` wraps are paid) and map each step to the code line its action names. If every step is something the code can do, it is a real bug. If a step does something the code cannot, the model is wrong: fix the model and say so.

When the code changes, change the model to describe it, one awaited call per action, before rerunning. Do not shape the model by what passes. Change `noDoublePay` only when the promise itself changed on purpose, with evidence.

Not covered, so a pass is not the whole story:

- A wallet that broadcasts the wrap and then throws without a hash is modeled as a decline. Such a wallet could pay twice.
- A wrap pending forever leaves the form waiting: this checks safety, not that a tip finishes.
- Two taps before the button re-renders disabled are not modeled (Preact re-renders in a microtask, before the next click).
- Several tabs or devices, wallet-side replacement or cancellation, the tip message, and anything after the wrap is mined.

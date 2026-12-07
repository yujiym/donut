// A tipper's payment, from the tip form's button to the chain: does a retry after an error ever pay twice?
//
// Code it models (formal/tipSend.sync.test.ts fails when it changes; re-read this model, then update model-sync):
// - src/client/components/TipForm.tsx `submit`: after an error the button is enabled again and the same form, with the
//   same amount, sends again. A `TipPending` instead keeps the form `busy` (no new send) until `checkAgain` learns the
//   wrap's outcome. "Tip again" on the thank-you card starts a new tip.
// - src/client/lib/zerc20.ts `sendTip`: each call asks the SDK for `depositTransactions`, which wraps into a FRESH burn
//   address every time, then sends approve and wrap and waits for each receipt (`waitForTransactionReceipt`). A failed
//   wait for the wrap throws `TipPending` with the wrap's hash; `waitForTip` waits on that same hash again.
// - viem `waitForTransactionReceipt`: gives up after 180 s (`timeout = 180_000`) and throws, while the transaction
//   it waited for can still be mined.
// Approve, wrap and every receipt wait are one step each here, as each is one awaited call in `sendTip`.
// model-sync: 5bb343477cb3a64a the chain-approval check and the balance text throw before any send (declined); pickToken only clears the error
module tipSend {
  type Phase = Idle | Approving | Wrapping | Waiting | Unconfirmed | Failed | Done
  // A wrap transaction once the tipper's wallet broadcast it.
  type Wrap = Pending | Mined | Reverted

  // At most this many wraps in one run: enough for a tip and two retries.
  pure val MAX_WRAPS = 3

  var phase: Phase
  // Tips the tipper meant to pay: a submit from a fresh form counts, a retry of the failed one does not.
  var intended: int
  // Every wrap broadcast, in order; the current attempt's is the last.
  var wraps: List[Wrap]

  pure def countMined(ws: List[Wrap]): int = ws.foldl(0, (n, w) => if (w == Mined) n + 1 else n)
  val paid = countMined(wraps)
  def current = wraps[wraps.length() - 1]

  action init = all { phase' = Idle, intended' = 0, wraps' = [] }

  // TipForm `submit`: from a fresh form (a new tip) or after an error (the same tip, tried again).
  action submit = all {
    phase == Idle or phase == Failed,
    wraps.length() < MAX_WRAPS,
    intended' = if (phase == Idle) intended + 1 else intended,
    phase' = Approving,
    wraps' = wraps,
  }

  // `sendTip`: the approve is sent and its receipt is a success (for a native token the SDK sends no approve).
  action approveOk = all { phase == Approving, phase' = Wrapping, intended' = intended, wraps' = wraps }

  // The wallet declines either transaction, or something before the broadcast throws: nothing is paid by this attempt.
  action declined = all { (phase == Approving or phase == Wrapping), phase' = Failed, intended' = intended, wraps' = wraps }

  // `wc.sendTransaction` for the wrap returns its hash: the payment is on its way, to this attempt's fresh burn address.
  action wrapSent = all { phase == Wrapping, phase' = Waiting, intended' = intended, wraps' = wraps.append(Pending) }

  // The chain settles any broadcast wrap, whatever the form shows meanwhile.
  action settle = {
    nondet i = 0.to(MAX_WRAPS - 1).oneOf()
    nondet outcome = Set(Mined, Reverted).oneOf()
    all { i < wraps.length(), wraps[i] == Pending, wraps' = wraps.replaceAt(i, outcome), phase' = phase, intended' = intended }
  }

  // `waitForTransactionReceipt` for the wrap: success shows the thank-you card.
  action receiptOk = all { phase == Waiting, current == Mined, phase' = Done, intended' = intended, wraps' = wraps }
  // ...a reverted receipt throws "Transaction … reverted".
  action receiptReverted = all { phase == Waiting, current == Reverted, phase' = Failed, intended' = intended, wraps' = wraps }
  // ...or it gives up (or the RPC fails) while the wrap is still pending: `TipPending`, and the form shows "Check again".
  action receiptTimeout = all { phase == Waiting, current == Pending, phase' = Unconfirmed, intended' = intended, wraps' = wraps }

  // TipForm `checkAgain` -> `waitForTip` on the same hash: mined shows the thank-you card...
  action checkMined = all { phase == Unconfirmed, current == Mined, phase' = Done, intended' = intended, wraps' = wraps }
  // ...reverted is an error, and nothing was paid, so the form may send again. Still pending: it stays Unconfirmed.
  action checkReverted = all { phase == Unconfirmed, current == Reverted, phase' = Failed, intended' = intended, wraps' = wraps }

  // "Tip again" on the thank-you card.
  action tipAgain = all { phase == Done, phase' = Idle, intended' = intended, wraps' = wraps }

  action step = any {
    submit, approveOk, declined, wrapSent, settle, receiptOk, receiptReverted, receiptTimeout, checkMined, checkReverted, tipAgain,
  }

  // Not the code: the flow before commit "Keep a tip pending...", where a timed-out wait was a plain error and the form
  // sent again. The check must find the double payment here (SKILL.md, "Able to fail").
  action receiptTimeoutBeforeFix = all { phase == Waiting, current == Pending, phase' = Failed, intended' = intended, wraps' = wraps }
  action stepBeforeFix = any { submit, approveOk, declined, wrapSent, settle, receiptOk, receiptReverted, receiptTimeoutBeforeFix, tipAgain }

  // The property: a tipper never pays more tips than they meant to.
  val noDoublePay = paid <= intended
}

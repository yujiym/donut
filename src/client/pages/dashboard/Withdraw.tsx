import type { Balance, FeeQuote } from '@zerc20/wallet-sdk';
import { useEffect, useState } from 'preact/hooks';
import { formatUnits, isAddress, parseUnits } from 'viem';
import { type CreatorSession, errorText, fmt, payingSymbol } from '../../lib/zerc20';

/** Withdrawing one token's balance, opened under its row in Received. */
export function Withdraw({ session, balance }: { session: CreatorSession; balance: Balance }) {
  const token = balance.token;
  const [amount, setAmount] = useState('');
  const [to, setTo] = useState<string>(session.kind === 'browser' ? session.address : '');
  const [quote, setQuote] = useState<FeeQuote | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  // The proof needs some 25 MB of prover files: fetch them while the form is filled in.
  useEffect(() => void session.wallet.preloadProver().catch(() => {}), [session]);
  const fees = (value: bigint) => session.wallet.fees({ kind: 'withdraw', token, amount: value });

  async function getQuote() {
    setError('');
    setQuote(null);
    try {
      setQuote(await fees(parseUnits(amount, token.decimals)));
    } catch (e) {
      setError(errorText(e));
    }
  }

  /** All of it, less the fees (the SDK's figure, merges included). */
  async function max() {
    setError('');
    setQuote(null);
    try {
      const m = await session.wallet.maxAmount({ kind: 'withdraw', token });
      if (m.amount <= 0n) throw new Error('This balance does not cover the withdrawal fee.');
      setAmount(formatUnits(m.amount, token.decimals));
      setQuote(await fees(m.amount));
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function withdraw() {
    if (!quote || !isAddress(to)) return;
    setError('');
    try {
      setStatus('Proving on this device…');
      const op = await session.wallet.withdraw({ to, token, amount: parseUnits(amount, token.decimals), maxFee: quote.fee, unwrap: true });
      setStatus('Sent. Waiting for the block…');
      await op.wait();
      setStatus('Withdrawn.');
      setQuote(null);
    } catch (e) {
      setStatus('');
      setError(errorText(e));
    }
  }

  return (
    <div className="grid gap-2 rounded-card bg-bg p-3">
      <div className="flex gap-2">
        <input
          inputMode="decimal"
          aria-label={`Amount in ${payingSymbol(token)}`}
          placeholder="Amount"
          value={amount}
          onInput={(e) => { setAmount(e.currentTarget.value); setQuote(null); }}
        />
        <button className="chip shrink-0 px-3 text-ui" onClick={max} disabled={!!status && status !== 'Withdrawn.'}>Max</button>
      </div>
      <input aria-label="To" placeholder="To 0x…" value={to} onInput={(e) => setTo(e.currentTarget.value)} />
      {to && !isAddress(to) && <p className="text-ui text-bad">Enter a valid wallet address.</p>}
      <p className="text-ui text-warn">A withdrawal is public: the address and amount show on chain. Withdrawing straight to an exchange links it to you.</p>
      {quote && <p className="text-ui text-muted">Fee {fmt(quote.fee, token)} (relayer {fmt(quote.relayer, token)} + {quote.protocolBps / 100}% protocol), on top of the amount.</p>}
      {!quote ? (
        <button onClick={getQuote} disabled={!(Number(amount) > 0)}>Quote fee</button>
      ) : (
        <button onClick={withdraw} disabled={!isAddress(to) || (!!status && status !== 'Withdrawn.')}>Withdraw {amount} {payingSymbol(token)}</button>
      )}
      {status && <p className="text-ui text-muted">{status}</p>}
      {error && <p className="text-bad">{error}</p>}
    </div>
  );
}

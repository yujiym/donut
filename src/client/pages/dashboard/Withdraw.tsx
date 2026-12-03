import type { FeeQuote, Token } from '@zerc20/wallet-sdk';
import { useState } from 'preact/hooks';
import { isAddress, parseUnits } from 'viem';
import { type CreatorSession, errorText, fmt, tokenKey, tokenLabel } from '../../lib/zerc20';

export function Withdraw({ session }: { session: CreatorSession }) {
  const spendable = session.wallet.balances().filter((b) => b.spendable > 0n);
  const [tokenK, setTokenK] = useState('');
  const [amount, setAmount] = useState('');
  const [to, setTo] = useState<string>(session.kind === 'browser' ? session.address : '');
  const [quote, setQuote] = useState<FeeQuote | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const token: Token | undefined = (spendable.find((b) => tokenKey(b.token) === tokenK) ?? spendable[0])?.token;
  if (!token) return null;

  async function getQuote() {
    setError('');
    setQuote(null);
    try {
      setQuote(await session.wallet.fees({ kind: 'withdraw', token: token!, amount: parseUnits(amount, token!.decimals) }));
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function withdraw() {
    if (!quote || !isAddress(to)) return;
    setError('');
    try {
      setStatus('Proving on this device…');
      const op = await session.wallet.withdraw({ to, token: token!, amount: parseUnits(amount, token!.decimals), maxFee: quote.fee, unwrap: true });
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
    <section className="card">
      <h2>Withdraw</h2>
      <p className="text-ui text-warn">A withdrawal is public: the address and amount show on chain. Withdrawing straight to an exchange links it to you.</p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="flex-1" value={tokenKey(token)} onChange={(e) => { setTokenK(e.currentTarget.value); setQuote(null); }}>
          {spendable.map((b) => <option key={tokenKey(b.token)} value={tokenKey(b.token)}>{tokenLabel(b.token)} · {fmt(b.spendable, b.token)}</option>)}
        </select>
        <input className="flex-1" inputMode="decimal" placeholder="Amount" value={amount} onInput={(e) => { setAmount(e.currentTarget.value); setQuote(null); }} />
      </div>
      <label>To<input placeholder="0x…" value={to} onInput={(e) => setTo(e.currentTarget.value)} /></label>
      {to && !isAddress(to) && <p className="text-bad">Enter a valid wallet address.</p>}
      {quote && <p className="text-ui text-muted">Fee {fmt(quote.fee, token)} (relayer {fmt(quote.relayer, token)} + {quote.protocolBps / 100}% protocol), on top of the amount.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {!quote ? (
          <button onClick={getQuote} disabled={!(Number(amount) > 0)}>Quote fee</button>
        ) : (
          <button onClick={withdraw} disabled={!isAddress(to) || !!status && status !== 'Withdrawn.'}>Withdraw</button>
        )}
        {status && <span className="text-ui text-muted">{status}</span>}
      </div>
      {error && <p className="text-bad">{error}</p>}
    </section>
  );
}

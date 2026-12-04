import type { Balance } from '@zerc20/wallet-sdk';
import { useState } from 'preact/hooks';
import { CHAIN_ICONS, TOKEN_ICONS } from '../../lib/icons';
import { CHAIN_NAMES, type CreatorSession, fmt, payingSymbol, tokenKey } from '../../lib/zerc20';
import { formatUnits } from 'viem';
import { Withdraw } from './Withdraw';

const REASON: Record<string, string> = {
  screening: 'screening',
  'awaiting-root': 'settling',
  incoming: 'incoming',
  'roots-halted': 'halted',
};

/** One row per token held, each with its own withdraw form, opened in place. */
export function Balances({ session }: { session: CreatorSession }) {
  const [open, setOpen] = useState('');
  const balances = session.wallet.balances().filter((b) => b.spendable > 0n || b.pending.length || b.blocked > 0n);
  return (
    <section className="card">
      <h2>Received</h2>
      {!balances.length && <p className="text-ui text-muted">Nothing yet. Tips show here about 10–20 minutes after they are sent.</p>}
      {balances.map((b, i) => {
        const key = tokenKey(b.token);
        return (
          <div key={key} className={`grid gap-3 ${i ? 'border-t border-line pt-3' : ''}`}>
            <Row b={b} open={open === key} onWithdraw={() => setOpen(open === key ? '' : key)} />
            {open === key && <Withdraw session={session} balance={b} />}
          </div>
        );
      })}
    </section>
  );
}

function Row({ b, open, onWithdraw }: { b: Balance; open: boolean; onWithdraw: () => void }) {
  const symbol = payingSymbol(b.token);
  const chain = String(b.token.chainId);
  return (
    <div className="flex items-center gap-3">
      <img src={TOKEN_ICONS[symbol]} alt="" className="size-8 shrink-0" />
      <div className="grid min-w-0 flex-1 leading-tight">
        <strong className="text-xl">{formatUnits(b.spendable, b.token.decimals)}</strong>
        <span className="flex flex-wrap items-center gap-1 text-badge text-muted">
          {b.token.symbol} ·{CHAIN_ICONS[chain] && <img src={CHAIN_ICONS[chain]} alt="" className="size-3.5" />}
          {CHAIN_NAMES[chain] ?? chain}
          {b.pending.map((p, i) => (
            <span key={i}>· +{fmt(p.amount, b.token)} {REASON[p.reason] ?? p.reason}</span>
          ))}
          {b.blocked > 0n && <span className="text-bad">· {fmt(b.blocked, b.token)} rejected</span>}
        </span>
      </div>
      {b.spendable > 0n && (
        <button className={`px-3 py-1 text-ui ${open ? 'chip' : ''}`} aria-expanded={open} onClick={onWithdraw}>
          Withdraw
        </button>
      )}
    </div>
  );
}

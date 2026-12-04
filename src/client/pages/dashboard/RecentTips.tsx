import type { Wallet } from '@zerc20/wallet-sdk';
import { formatUnits } from 'viem';
import { donutBadge } from '../../lib/donuts';
import { CHAIN_NAMES, fmt, payingSymbol } from '../../lib/zerc20';

/** The last tips in, newest first, counted in donuts where they are a whole number of them. */
export function RecentTips({ wallet }: { wallet: Wallet }) {
  const tips = wallet.activity().filter((a) => a.kind === 'deposited' || a.kind === 'received' || a.kind === 'sale').slice(0, 20);
  if (!tips.length) return null;
  return (
    <section className="card">
      <h2>Recent tips</h2>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-ui">
        {tips.map((a) => (
          // On a phone the date drops below as a whole, rather than each part wrapping in its own column.
          <li key={a.id} className="flex flex-wrap items-baseline gap-x-2">
            <strong className="font-semibold whitespace-nowrap">{donutBadge(payingSymbol(a.token), formatUnits(a.amount, a.token.decimals))}</strong>
            <span className="whitespace-nowrap">
              {fmt(a.amount, a.token)} · {CHAIN_NAMES[String(a.token.chainId)] ?? a.token.chainId}
            </span>
            <span className="ml-auto whitespace-nowrap text-muted">{a.at?.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) ?? '…'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

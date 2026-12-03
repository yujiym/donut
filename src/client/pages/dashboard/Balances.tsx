import type { Wallet } from '@zerc20/wallet-sdk';
import { CHAIN_NAMES, fmt } from '../../lib/zerc20';

const REASON: Record<string, string> = {
  screening: 'screening',
  'awaiting-root': 'settling',
  incoming: 'incoming',
  'roots-halted': 'halted',
};

export function Balances({ wallet }: { wallet: Wallet }) {
  const balances = wallet.balances().filter((b) => b.spendable > 0n || b.pending.length || b.blocked > 0n);
  const activity = wallet.activity().filter((a) => a.kind === 'deposited' || a.kind === 'received' || a.kind === 'sale').slice(0, 20);
  return (
    <section className="card">
      <h2>Received</h2>
      {!balances.length && <p className="text-ui text-muted">Nothing yet. Tips show here about 10–20 minutes after they are sent.</p>}
      {balances.length > 0 && (
        <table>
          <tbody>
            {balances.map((b) => (
              <tr key={`${b.token.chainId}:${b.token.tokenId}`}>
                <td>{CHAIN_NAMES[String(b.token.chainId)]}</td>
                <td><strong>{fmt(b.spendable, b.token)}</strong></td>
                <td className="text-ui text-muted">
                  {b.pending.map((p) => `+${fmt(p.amount, b.token)} ${REASON[p.reason] ?? p.reason}`).join(', ')}
                  {b.blocked > 0n && <span className="text-bad"> {fmt(b.blocked, b.token)} rejected</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {activity.length > 0 && (
        <details>
          <summary className="text-ui text-muted">Recent tips</summary>
          <table>
            <tbody>
              {activity.map((a) => (
                <tr key={a.id}>
                  <td className="text-ui text-muted">{a.at?.toLocaleString() ?? '…'}</td>
                  <td>{fmt(a.amount, a.token)}</td>
                  <td className="text-ui text-muted">{CHAIN_NAMES[String(a.token.chainId)]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

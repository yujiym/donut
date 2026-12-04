import { useEffect, useState } from 'preact/hooks';
import { donutBadge } from '../../lib/donuts';
import { type CreatorSession, type ReceivedMessage, errorText, readMessages } from '../../lib/zerc20';

/** Messages tipped on chain to this account, opened here with the key from the seed. */
export function Messages({ session, syncs }: { session: CreatorSession; syncs: number }) {
  const [msgs, setMsgs] = useState<ReceivedMessage[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    readMessages(session).then(setMsgs, (e) => setError(errorText(e)));
  }, [session, syncs]);

  return (
    <section className="card">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="flex-1">Messages</h2>
        {/* The amount shown is the tip's own, read from chain, not anything the sender wrote. */}
        <span className="text-badge text-muted">only you can read these</span>
      </div>
      {error && <p className="text-bad">{error}</p>}
      {msgs === null && !error && <p className="text-ui text-muted">Reading…</p>}
      {msgs?.length === 0 && <p className="text-ui text-muted">No messages yet.</p>}
      {msgs?.map((m, i) => {
        const [value = '', symbol = ''] = m.amount.split(' ');
        const donuts = donutBadge(symbol, value);
        return (
          <div key={m.id} className={`grid gap-1 ${i ? 'border-t border-line pt-2.5' : ''}`}>
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="flex-1 text-ui">{m.from || 'Anonymous'}</strong>
              <span className="text-badge text-muted">
                {[donuts, m.amount, m.at?.toLocaleDateString(undefined, { dateStyle: 'medium' }) ?? '…'].filter(Boolean).join(' · ')}
              </span>
            </div>
            {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
          </div>
        );
      })}
    </section>
  );
}

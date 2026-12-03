import { useEffect, useState } from 'preact/hooks';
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
      <h2>Messages</h2>
      {error && <p className="text-bad">{error}</p>}
      {msgs === null && !error && <p className="text-ui text-muted">Reading…</p>}
      {msgs?.length === 0 && <p className="text-ui text-muted">No messages yet.</p>}
      {msgs?.map((m) => (
        <div key={m.id} className="border-t border-line pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="flex-1">{m.from || 'Anonymous'}</strong>
            <span className="text-ui text-muted">{m.amount} · {m.at?.toLocaleDateString() ?? '…'}</span>
          </div>
          {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
        </div>
      ))}
      <p className="text-ui text-muted">Messages are on chain, readable only with your key. The amount is the tip's own, not what the sender claims.</p>
    </section>
  );
}

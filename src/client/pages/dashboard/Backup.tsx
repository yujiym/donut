import { useState } from 'preact/hooks';
import { type CreatorSession, errorText } from '../../lib/zerc20';

/** A passkey account's 24 words, behind a banner at the top: shown only after the passkey is asked again. */
export function Backup({ session }: { session: CreatorSession }) {
  const [words, setWords] = useState<string[] | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  if (!session.recoveryPhrase) return null;
  const reveal = session.recoveryPhrase;

  async function show() {
    setError('');
    try {
      setStatus('Unlock with your passkey…');
      setWords((await reveal()).split(' '));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setStatus('');
    }
  }

  return (
    <section className="grid gap-3 rounded-card border border-orange-200 bg-orange-50 px-3 py-2.5" aria-labelledby="backup-title">
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true">🔐</span>
        <div className="grid min-w-0 flex-1">
          <h2 id="backup-title" className="text-ui font-semibold">Back up your recovery phrase</h2>
          <p className="text-badge text-muted">
            Your passkey opens this account only on {location.hostname}. These words reopen it anywhere: anyone who has them can
            spend your tips, so keep them offline.
          </p>
        </div>
        {words ? (
          <button className="chip px-3 py-1 text-ui" onClick={() => setWords(null)}>Hide</button>
        ) : (
          <button className="chip px-3 py-1 text-ui" onClick={show} disabled={!!status}>Show</button>
        )}
      </div>
      {words && (
        <ol className="m-0 grid list-none grid-cols-2 gap-1.5 rounded-card border border-line bg-card p-3 sm:grid-cols-4">
          {words.map((w, i) => (
            <li key={i} className="flex gap-1.5 text-ui">
              <span className="w-5 text-right text-muted">{i + 1}</span>
              <span className="font-semibold">{w}</span>
            </li>
          ))}
        </ol>
      )}
      {status && <p className="text-ui text-muted">{status}</p>}
      {error && <p className="text-bad">{error}</p>}
    </section>
  );
}

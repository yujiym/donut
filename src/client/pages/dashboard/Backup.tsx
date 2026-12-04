import { useState } from 'preact/hooks';
import { type CreatorSession, errorText } from '../../lib/zerc20';

/** The 24 words behind a passkey account, shown only after the passkey is asked again. */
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
    <section className="grid gap-2" aria-labelledby="backup-title">
      <h2 id="backup-title" className="flex items-center gap-1.5">
        <span aria-hidden="true">🔐</span>
        Recovery phrase
      </h2>
      <p className="text-ui text-muted">
        Your passkey works only on {location.hostname}. These 24 words reopen your account anywhere, even if the passkey or
        this site is gone. Anyone who has them can spend your tips: write them down and keep them offline.
      </p>
      {words ? (
        <>
          <ol className="m-0 grid list-none grid-cols-2 gap-1.5 rounded-card border border-line bg-card p-3 sm:grid-cols-4">
            {words.map((w, i) => (
              <li key={i} className="flex gap-1.5 text-ui">
                <span className="w-5 text-right text-muted">{i + 1}</span>
                <span className="font-semibold">{w}</span>
              </li>
            ))}
          </ol>
          <div>
            <button className="chip px-3 py-1.5 text-ui" onClick={() => setWords(null)}>Hide</button>
          </div>
        </>
      ) : (
        <div>
          <button onClick={show} disabled={!!status}>Show recovery phrase</button>
        </div>
      )}
      {status && <p className="text-ui text-muted">{status}</p>}
      {error && <p className="text-bad">{error}</p>}
    </section>
  );
}

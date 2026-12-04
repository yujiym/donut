import { useEffect, useState } from 'preact/hooks';
import { useAccount, type Connector } from 'wagmi';
import { type AccountKind, AccountChoice } from '../components/AccountChoice';
import { connectWallet, useWallets } from '../lib/eth';
import { type CreatorSession, accountId, errorText, openCreator, openPasskeyCreator, openPhraseCreator } from '../lib/zerc20';
import { Backup } from './dashboard/Backup';
import { Balances } from './dashboard/Balances';
import { Messages } from './dashboard/Messages';
import { Withdraw } from './dashboard/Withdraw';

export function Dashboard() {
  const [session, setSession] = useState<CreatorSession | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [syncs, setSyncs] = useState(0);
  const wallets = useWallets();
  const [choice, setKind] = useState<AccountKind | null>(null);
  const kind = choice ?? (wallets.length ? 'browser' : 'passkey');
  const { address } = useAccount();
  const [phrase, setPhrase] = useState<string | null>(null);

  // Another account in the wallet: this session is not it any more.
  useEffect(() => {
    if (session?.kind === 'browser' && address?.toLowerCase() !== session.address.toLowerCase()) {
      setSession(null);
    }
  }, [address, session]);

  async function connect(wallet: Connector | 'passkey' | 'phrase') {
    setError('');
    try {
      if (wallet === 'passkey') {
        setStatus('Unlock with your passkey…');
        setSession(await openPasskeyCreator());
      } else if (wallet === 'phrase') {
        setStatus('Opening your account…');
        setSession(await openPhraseCreator(phrase ?? ''));
        setPhrase(null);
      } else {
        setStatus('Connecting your wallet…');
        const client = await connectWallet(wallet);
        setStatus('Sign once to unlock your private account (this signature never leaves this device)…');
        setSession(await openCreator(client));
      }
      setStatus('');
    } catch (e) {
      setStatus('');
      setError(errorText(e));
    }
  }

  useEffect(() => {
    if (!session) return;
    const stop = session.wallet.autoSync(() => setSyncs((x) => x + 1), (e) => console.warn('sync', e));
    return () => {
      stop();
      void session.wallet.close();
    };
  }, [session]);

  if (!session) {
    return (
      <main>
        <h1>Dashboard</h1>
        <p className="text-ui text-muted">
          Use the wallet or passkey you signed your link with to see what you received and to withdraw it. No button yet?{' '}
          <a href="/">Make one</a>.
        </p>
        <AccountChoice value={kind} onChange={setKind} />
        <div className="flex flex-wrap items-center gap-2">
          {kind === 'passkey' ? (
            <>
              <button onClick={() => connect('passkey')} disabled={!!status}>Open with passkey</button>
              {phrase === null && (
                <button className="chip px-3 py-1.5 text-ui" onClick={() => setPhrase('')} disabled={!!status}>
                  Use recovery phrase
                </button>
              )}
            </>
          ) : wallets.length ? (
            wallets.map((w) => (
              <button key={w.uid} onClick={() => connect(w)} disabled={!!status}>
                {wallets.length > 1 ? `Connect ${w.name}` : 'Connect wallet'}
              </button>
            ))
          ) : (
            <p className="text-ui text-warn">No browser wallet found. Install one, or use a passkey.</p>
          )}
        </div>
        {kind === 'passkey' && phrase !== null && (
          <div className="grid gap-2">
            <label>
              Recovery phrase
              <textarea
                rows={3}
                autoComplete="off"
                spellcheck={false}
                placeholder="24 words, separated by spaces"
                value={phrase}
                onInput={(e) => setPhrase(e.currentTarget.value)}
              />
            </label>
            <div>
              <button onClick={() => connect('phrase')} disabled={!!status || !phrase.trim()}>Open with recovery phrase</button>
            </div>
          </div>
        )}
        {status && <p className="text-ui text-muted">{status}</p>}
        {error && <p className="text-bad">{error}</p>}
      </main>
    );
  }

  return (
    <main>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="flex-1">Dashboard</h1>
        <code className="rounded-full border border-line px-2 py-0.5 text-badge" title={session.address}>{accountId(session.address).slice(0, 18)}…</code>
      </div>
      <Balances wallet={session.wallet} />
      <Messages session={session} syncs={syncs} />
      <Withdraw session={session} />
      <Backup session={session} />
    </main>
  );
}

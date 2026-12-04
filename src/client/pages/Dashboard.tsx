import { useEffect, useState } from 'preact/hooks';
import { useAccount, type Connector } from 'wagmi';
import { type AccountKind, AccountChoice } from '../components/AccountChoice';
import { connectWallet, useWallets } from '../lib/eth';
import { type CreatorSession, errorText, openCreator, openPasskeyCreator, openPhraseCreator } from '../lib/zerc20';
import { SiteFooter } from '../components/SiteFooter';
import { AccountMenu } from './dashboard/AccountMenu';
import { Backup } from './dashboard/Backup';
import { Balances } from './dashboard/Balances';
import { Messages } from './dashboard/Messages';
import { RecentTips } from './dashboard/RecentTips';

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

  const top = (
    <div className="flex items-center gap-2.5">
      <a href="/" className="flex items-center gap-2 text-lg font-bold text-fg no-underline">
        <img src="/donut.svg" alt="donut" width={30} height={30} />
        Dashboard
      </a>
      {session && <AccountMenu session={session} onSignOut={() => setSession(null)} />}
    </div>
  );

  if (!session) {
    return (
      <main className="flex min-h-dvh flex-col pb-0">
        {top}
        <div className="mx-auto mt-12 grid w-full max-w-md justify-items-center gap-3.5 text-center max-sm:mt-8">
          <h1 className="text-2xl">Open your dashboard</h1>
          <p className="text-ui text-muted">Use the wallet or passkey you signed your link with: see your tips, read messages, withdraw.</p>
          <div className="w-full">
            <AccountChoice value={kind} onChange={setKind} />
          </div>
          <div className="grid w-full gap-2">
            {kind === 'passkey' ? (
              <button className="w-full py-2.5 font-semibold" onClick={() => connect('passkey')} disabled={!!status}>Open with passkey</button>
            ) : wallets.length ? (
              wallets.map((w) => (
                <button key={w.uid} className="w-full py-2.5 font-semibold" onClick={() => connect(w)} disabled={!!status}>
                  {wallets.length > 1 ? `Connect ${w.name}` : 'Connect wallet'}
                </button>
              ))
            ) : (
              <p className="text-ui text-warn">No browser wallet found. Install one, or use a passkey.</p>
            )}
          </div>
          {kind === 'passkey' && phrase === null && (
            <button className="bg-transparent p-0 text-ui text-fg underline border-0" onClick={() => setPhrase('')} disabled={!!status}>
              Use recovery phrase
            </button>
          )}
          {kind === 'passkey' && phrase !== null && (
            <div className="grid w-full gap-2 text-left">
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
              <button onClick={() => connect('phrase')} disabled={!!status || !phrase.trim()}>Open with recovery phrase</button>
            </div>
          )}
          {status && <p className="text-ui text-muted">{status}</p>}
          {error && <p className="text-bad">{error}</p>}
          <p className="text-ui text-muted">
            No button yet? <a href="/" className="text-fg">Make one →</a>
          </p>
        </div>
        <SiteFooter here="dashboard" />
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col pb-0">
      {top}
      <div className="mt-5 grid gap-3.5">
        <Backup session={session} />
        <Balances session={session} />
        <Messages session={session} syncs={syncs} />
        <RecentTips wallet={session.wallet} />
      </div>
      <SiteFooter here="dashboard" />
    </main>
  );
}

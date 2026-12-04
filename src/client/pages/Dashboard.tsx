import { useEffect, useRef, useState } from 'preact/hooks';
import { useAccount, type Connector } from 'wagmi';
import { type AccountKind, AccountChoice } from '../components/AccountChoice';
import { connectWallet, useWallets } from '../lib/eth';
import { type Remembered, forget, recall } from '../lib/remember';
import {
  type CreatorSession, errorText, loadNetwork, openCreator, openPasskeyCreator, openPhraseCreator, passkeySession, phraseSession,
} from '../lib/zerc20';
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
  const { address, connector: active, status: link } = useAccount();
  const [phrase, setPhrase] = useState<string | null>(null);
  // The account kept from the last visit until Sign out; `undefined` while it is read.
  const [remembered, setRemembered] = useState<Remembered | null | undefined>(undefined);
  const reopened = useRef(false);

  useEffect(() => {
    recall().then(setRemembered);
  }, []);

  // Another account in the wallet, or the wallet let go of this site: this session is not it any more. It stays
  // remembered, so coming back to that account opens it again without a signature.
  useEffect(() => {
    if (session?.kind !== 'browser') return;
    if (link === 'disconnected' || (link === 'connected' && address?.toLowerCase() !== session.address.toLowerCase())) {
      setSession(null);
    }
  }, [address, link, session]);

  // Reopens the remembered account without asking: a browser wallet once it reconnects to this site by itself, on the
  // same address; a passkey or a recovery phrase at once (a passkey is still asked again before a spend).
  useEffect(() => {
    if (!remembered || session || reopened.current) return;
    let open: () => Promise<CreatorSession>;
    if (remembered.kind === 'browser') {
      if (link !== 'connected' || !active || address?.toLowerCase() !== remembered.address.toLowerCase()) return;
      open = async () => openCreator(await connectWallet(active), { seed: remembered.seed });
    } else if (remembered.kind === 'passkey' && remembered.credentialId) {
      open = () => passkeySession(loadNetwork(), remembered.seed, remembered.credentialId!);
    } else {
      open = () => phraseSession(remembered.seed);
    }
    reopened.current = true;
    setStatus('Opening your dashboard…');
    open().then(
      (s) => { setSession(s); setStatus(''); },
      (e) => { setStatus(''); setError(errorText(e)); },
    );
  }, [remembered, session, link, active, address]);

  // No buttons flashing up while the remembered account is read or its wallet is still reconnecting.
  const waiting =
    remembered === undefined ||
    (!!remembered && !reopened.current && remembered.kind === 'browser' && (link === 'reconnecting' || link === 'connecting'));
  const busy = status || (waiting && !session ? 'Opening your dashboard…' : '');

  function signOut() {
    setSession(null);
    setRemembered(null);
    void forget();
  }

  async function connect(wallet: Connector | 'passkey' | 'phrase') {
    setError('');
    try {
      if (wallet === 'passkey') {
        setStatus('Unlock with your passkey…');
        setSession(await openPasskeyCreator(false, { remember: true }));
      } else if (wallet === 'phrase') {
        setStatus('Opening your account…');
        setSession(await openPhraseCreator(phrase ?? '', { remember: true }));
        setPhrase(null);
      } else {
        setStatus('Connecting your wallet…');
        const client = await connectWallet(wallet);
        // This address was open here before: its seed is kept, so no signature is needed.
        const seed = remembered?.kind === 'browser' && remembered.address.toLowerCase() === client.account.address.toLowerCase()
          ? remembered.seed
          : undefined;
        if (!seed) setStatus('Sign once to unlock your private account (this signature never leaves this device)…');
        setSession(await openCreator(client, { seed, remember: true }));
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
      {session && <AccountMenu session={session} onSignOut={signOut} />}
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
              <button className="w-full py-2.5 font-semibold" onClick={() => connect('passkey')} disabled={!!busy}>Open with passkey</button>
            ) : wallets.length ? (
              wallets.map((w) => (
                <button key={w.uid} className="w-full py-2.5 font-semibold" onClick={() => connect(w)} disabled={!!busy}>
                  {wallets.length > 1 ? `Connect ${w.name}` : 'Connect wallet'}
                </button>
              ))
            ) : (
              <p className="text-ui text-warn">No browser wallet found. Install one, or use a passkey.</p>
            )}
          </div>
          {kind === 'passkey' && phrase === null && (
            <button className="bg-transparent p-0 text-ui text-fg underline border-0" onClick={() => setPhrase('')} disabled={!!busy}>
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
              <button onClick={() => connect('phrase')} disabled={!!busy || !phrase.trim()}>Open with recovery phrase</button>
            </div>
          )}
          {busy && <p className="text-ui text-muted">{busy}</p>}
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

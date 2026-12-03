import { useEffect, useState } from 'preact/hooks';
import { type Profile, readToken } from '../../shared/profile';
import { useAccount, type Connector } from 'wagmi';
import { type Wc, connectWallet, useWallets } from '../lib/eth';
import { type CreatorSession, accountId, errorText, openCreator } from '../lib/zerc20';
import { Balances } from './dashboard/Balances';
import { Messages } from './dashboard/Messages';
import { ProfileEditor, savedLink } from './dashboard/ProfileEditor';
import { Share } from './dashboard/Share';
import { Withdraw } from './dashboard/Withdraw';

export function Dashboard() {
  const [wc, setWc] = useState<Wc | null>(null);
  const [session, setSession] = useState<CreatorSession | null>(null);
  const [link, setLink] = useState<{ token: string; profile: Profile } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [syncs, setSyncs] = useState(0);
  const wallets = useWallets();
  const { address } = useAccount();

  // Another account in the wallet: this session is not it any more.
  useEffect(() => {
    if (session && address?.toLowerCase() !== session.address.toLowerCase()) {
      setSession(null);
      setWc(null);
      setLink(null);
    }
  }, [address, session]);

  async function connect(wallet: Connector) {
    setError('');
    try {
      setStatus('Connecting your wallet…');
      const client = await connectWallet(wallet);
      setWc(client);
      setStatus('Sign once to unlock your private account (this signature never leaves this device)…');
      const s = await openCreator(client);
      const saved = savedLink(s.address);
      if (saved) setLink({ token: saved, profile: await readToken(saved) });
      setSession(s);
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

  if (!session || !wc) {
    return (
      <main>
        <h1>Your tip page</h1>
        <p className="text-ui text-muted">
          Connect the wallet you want to receive with. It becomes your zERC20 account: tips land in it privately, and only
          this wallet can spend them. There is no sign-up and nothing is stored on our side.
        </p>
        {wallets.length ? (
          <div className="flex flex-wrap items-center gap-2">
            {wallets.map((w) => (
              <button key={w.uid} className="primary" onClick={() => connect(w)} disabled={!!status}>
                {wallets.length > 1 ? `Connect ${w.name}` : 'Connect wallet'}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-warn">No browser wallet found. Install MetaMask, Rabby or another wallet.</p>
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
      <ProfileEditor session={session} wc={wc} onLink={(token, profile) => setLink({ token, profile })} />
      {link && <Share profile={link.profile} token={link.token} />}
      <Balances wallet={session.wallet} />
      <Messages session={session} syncs={syncs} />
      <Withdraw session={session} />
    </main>
  );
}

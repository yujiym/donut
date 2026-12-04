import { Loading } from './Loading';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Hex } from 'viem';
import type { Profile } from '../../shared/profile';
import { MAX_FROM, MAX_MESSAGE_BYTES, MAX_TEXT, messageBytes, sealTipMessage } from '../../shared/seal';
import type { Connector } from 'wagmi';
import walletConnectIcon from '../icons/wallet-walletconnect.svg';
import { DONUT_COUNTS, donutAmount, donutCount } from '../lib/donuts';
import { approvedChains, chainById, connectWallet, endSession, useWalletConnect, useWallets } from '../lib/eth';
import { chainNotApprovedText } from '../lib/walletHelp';
import { CHAIN_NAMES, TipPending, type TipStep, type Token, errorText, payingSymbol, sendTip, tokenKey, tokenLabel, tokensOf, waitForTip, warmTipper } from '../lib/zerc20';

const STEPS: { key: TipStep; label: string }[] = [
  { key: 'preparing', label: 'Preparing a fresh private address' },
  { key: 'switch-chain', label: 'Switching network' },
  { key: 'approve', label: 'Approve in your wallet' },
  { key: 'wrap', label: 'Send the tip' },
  { key: 'confirming', label: 'Waiting for the block' },
];
const ORDER: TipStep[] = ['preparing', 'burn-address', 'switch-chain', 'approve', 'wrap', 'confirming', 'done'];
const at = (s: TipStep) => ORDER.indexOf(s === 'burn-address' ? 'preparing' : s);

export type TipEvent = { type: 'donut:submitted' | 'donut:confirmed' | 'donut:failed' };

export function TipForm(props: {
  profile: Profile;
  /** The profile token, for the link that opens the full page when this frame has no wallet. */
  token: string;
  compact?: boolean;
  /** The token picked first, if the profile takes it. */
  defaultToken?: string;
  /** A heading inside the card, for the widget (outside it, on a transparent frame, it may not read on the page). */
  title?: string;
  onEvent?: (e: TipEvent) => void;
}) {
  const { profile, compact, onEvent } = props;
  const [tokens, setTokens] = useState<Token[]>([]);
  const [tokenK, setTokenK] = useState(
    props.defaultToken && profile.tokens.includes(props.defaultToken) ? props.defaultToken : (profile.tokens[0] ?? ''),
  );
  // A free amount, used once no donut count is picked.
  const [amount, setAmount] = useState('');
  const [custom, setCustom] = useState(false);
  const [count, setCount] = useState<number | null>(1);
  const [choosing, setChoosing] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [from, setFrom] = useState('');
  const [step, setStep] = useState<TipStep | null>(null);
  const [error, setError] = useState('');
  // A wrap sent whose outcome is not known yet: no new tip until it is (formal/tipSend.qnt, noDoublePay).
  const [pending, setPending] = useState<TipPending | null>(null);
  const [tx, setTx] = useState<{ hash: Hex; chainId: bigint } | null>(null);
  const [loadError, setLoadError] = useState('');
  const browserWallets = useWallets();
  const walletConnect = useWalletConnect();
  // WalletConnect's QR dialog needs the whole window, so the compact embed hands off to the tip page instead.
  const wallets = browserWallets;

  useEffect(() => {
    warmTipper();
    tokensOf(profile.tokens).then(setTokens, (e) => setLoadError(errorText(e)));
  }, [profile.tokens]);

  const token = useMemo(() => tokens.find((t) => tokenKey(t) === tokenK) ?? tokens[0], [tokens, tokenK]);
  const symbol = token ? payingSymbol(token) : '';
  const value = (count !== null && donutAmount(symbol, count)) || amount;
  const busy = sending || pending !== null || (step !== null && step !== 'done');
  const takesMessages = !!profile.msgKey;
  const hasMessage = takesMessages && (message.trim() || from.trim());
  const bytesLeft = MAX_MESSAGE_BYTES - messageBytes({ text: message.trim(), from: from.trim() });

  // An error is about the coin it was tried with, so another coin starts clean.
  function pickToken(k: string) {
    setTokenK(k);
    setError('');
  }

  async function submit(wallet: Connector) {
    if (!token) return;
    setChoosing(false);
    setSending(true);
    setError('');
    setTx(null);
    onEvent?.({ type: 'donut:submitted' });
    try {
      const sealed = hasMessage ? sealTipMessage({ text: message.trim(), from: from.trim() }, profile.msgKey) : undefined;
      const wc = await connectWallet(wallet);
      const approved = await approvedChains(wallet);
      if (approved && !approved.includes(Number(token.chainId))) {
        // A new session next time, so a wallet that can add the chain is asked again.
        await endSession(wallet);
        throw new Error(chainNotApprovedText(CHAIN_NAMES[String(token.chainId)] ?? chainById(token.chainId).name));
      }
      const hash = await sendTip({ wc, creator: profile.address, token, amount: value, message: sealed, onStep: setStep });
      setTx({ hash, chainId: token.chainId });
      onEvent?.({ type: 'donut:confirmed' });
    } catch (e) {
      setStep(null);
      if (e instanceof TipPending) setPending(e);
      else {
        setError(errorText(e));
        onEvent?.({ type: 'donut:failed' });
      }
    } finally {
      setSending(false);
    }
  }

  /** Asks again about the pending tip's own transaction; never sends another. */
  async function checkAgain() {
    if (!pending) return;
    setSending(true);
    try {
      const hash = await waitForTip(pending);
      setPending(null);
      setTx({ hash, chainId: pending.chainId });
      setStep('done');
      onEvent?.({ type: 'donut:confirmed' });
    } catch (e) {
      // Still unknown: it stays pending. Reverted: nothing was paid, so the form can send again.
      if (!(e instanceof TipPending)) {
        setPending(null);
        setError(errorText(e));
        onEvent?.({ type: 'donut:failed' });
      }
    } finally {
      setSending(false);
    }
  }

  const pendingExplorer = pending && chainById(pending.chainId).blockExplorers?.default.url;
  const pendingNote = pending && (
    <div role="status" className="grid gap-2 rounded-card border border-line p-3">
      <p className="text-ui text-warn">Your tip was sent and is still confirming. Do not send it again: it can still land.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="chip px-3 py-1 text-ui" onClick={checkAgain} disabled={sending}>{sending ? 'Checking…' : 'Check again'}</button>
        {pendingExplorer && (
          <a className="text-ui text-muted" href={`${pendingExplorer}/tx/${pending.hash}`} target="_blank" rel="noreferrer">View transaction</a>
        )}
      </div>
    </div>
  );

  if (loadError) return <p className="text-bad">Could not reach zERC20: {loadError}</p>;
  if (!tokens.length) return <Loading />;

  if (step === 'done' && tx) {
    const explorer = chainById(tx.chainId).blockExplorers?.default.url;
    return (
      <div className="card text-center">
        <h2>Thank you! 🎉</h2>
        <p className="text-ui text-muted">
          Your tip went to a fresh address only {profile.name || 'the creator'} can spend. It shows in their dashboard once
          screened (about 10–20 minutes).
        </p>
        {explorer && (
          <a className="text-ui text-muted" href={`${explorer}/tx/${tx.hash}`} target="_blank" rel="noreferrer">View transaction</a>
        )}
        <button onClick={() => { setStep(null); setMessage(''); }}>Tip again</button>
      </div>
    );
  }

  if (!compact) {
    const valid = Number(value) > 0;
    const unusual = valid && donutAmount(symbol, 1) !== undefined && donutCount(symbol, value) === undefined;
    // One browser wallet tips at once; several are picked after the click; none falls back to WalletConnect.
    const primary = browserWallets.length === 1 ? browserWallets[0] : browserWallets.length ? null : walletConnect;
    const tipLabel = `Tip ${value || '…'} ${symbol}`;
    return (
      <section className="card" aria-labelledby="tip-title">
        <h2 id="tip-title">Buy {profile.name || 'this creator'} a donut</h2>
        {donutAmount(symbol, 1) !== undefined && (
          <div className="grid grid-cols-3 gap-2">
            {DONUT_COUNTS.map((n) => (
              <button
                key={n}
                className="chip h-11"
                aria-pressed={count === n}
                aria-label={`${n} donut${n > 1 ? 's' : ''}, ${donutAmount(symbol, n)} ${symbol}`}
                disabled={busy}
                onClick={() => setCount(n)}
              >
                🍩 ×{n}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Amount in {symbol}</span>
            <input
              className="pr-14"
              inputMode="decimal"
              value={value}
              disabled={busy}
              onInput={(e) => { setCount(null); setAmount(e.currentTarget.value); }}
            />
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">{symbol}</span>
          </label>
          {tokens.length > 1 && (
            <select className="w-auto" aria-label="Pay with" value={token ? tokenKey(token) : ''} disabled={busy} onChange={(e) => pickToken(e.currentTarget.value)}>
              {tokens.map((t) => <option key={tokenKey(t)} value={tokenKey(t)}>{tokenLabel(t)}</option>)}
            </select>
          )}
        </div>
        {unusual && <p className="text-ui text-warn">An unusual amount is easier to match on chain than a donut count.</p>}
        {takesMessages && (
          <textarea rows={2} maxLength={MAX_TEXT} value={message} aria-label="Message (optional)" placeholder="Message (optional)" disabled={busy} onInput={(e) => setMessage(e.currentTarget.value)} />
        )}
        {hasMessage && bytesLeft < 0 && <p className="text-warn">Too long by {-bytesLeft} bytes: the end will be cut.</p>}
        {choosing ? (
          <div className="grid gap-2">
            {browserWallets.map((w) => <button key={w.uid} className="h-12" disabled={busy} onClick={() => submit(w)}>{`${tipLabel} with ${w.name}`}</button>)}
            <button className="chip" onClick={() => setChoosing(false)}>Cancel</button>
          </div>
        ) : primary || browserWallets.length ? (
          <button className="h-12 font-semibold" disabled={busy || !valid} onClick={() => (primary ? submit(primary) : setChoosing(true))}>
            {busy ? 'Working…' : tipLabel}
          </button>
        ) : (
          <p className="text-warn">Open this page in a browser with a wallet (MetaMask, Rabby, …) or in your wallet app's browser to tip.</p>
        )}
        {walletConnect && browserWallets.length > 0 && !choosing && (
          <p className="text-center text-ui text-muted">
            or{' '}
            <button className="inline-flex items-center gap-1 border-0 bg-transparent p-0 align-middle text-fg underline" disabled={busy || !valid} onClick={() => submit(walletConnect)}>
              <img src={walletConnectIcon} alt="" className="size-5" />
              WalletConnect
            </button>
          </p>
        )}
        {step && (
          <ul className="steps">
            {STEPS.map((s) => (
              <li key={s.key} className={at(step) > at(s.key) ? 'done' : at(step) === at(s.key) ? 'current' : ''}>{s.label}</li>
            ))}
          </ul>
        )}
        {pendingNote}
        {error && <p className="text-bad">{error}</p>}
        <p className="text-ui text-muted">Your address and the amount are public, as with any transfer.</p>
      </section>
    );
  }

  return (
    <div className="card">
      {props.title && <p className="font-semibold">{props.title}</p>}
      {tokens.length > 1 && (
        <label>
          Pay with
          <select value={token ? tokenKey(token) : ''} onChange={(e) => pickToken(e.currentTarget.value)} disabled={busy}>
            {tokens.map((t) => (
              <option key={tokenKey(t)} value={tokenKey(t)}>{tokenLabel(t)}</option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {donutAmount(symbol, 1) !== undefined &&
          DONUT_COUNTS.map((n) => (
            <button
              key={n}
              className="chip"
              aria-pressed={!custom && count === n}
              aria-label={`${n} donut${n > 1 ? 's' : ''}, ${donutAmount(symbol, n)} ${symbol}`}
              disabled={busy}
              onClick={() => { setCustom(false); setCount(n); }}
            >
              🍩 ×{n}
            </button>
          ))}
        <button className="chip" aria-pressed={custom} disabled={busy} onClick={() => { setAmount(value); setCount(null); setCustom(true); }}>Other</button>
      </div>
      {(custom || donutAmount(symbol, 1) === undefined) && (
        <label>
          Amount
          <input inputMode="decimal" value={value} onInput={(e) => { setCount(null); setAmount(e.currentTarget.value); }} disabled={busy} />
          <span className="text-ui text-warn">An unusual amount is easier to match on chain than a donut count.</span>
        </label>
      )}
      {takesMessages && !compact && (
        <>
          <label>
            Message (optional)
            <textarea rows={3} maxLength={MAX_TEXT} value={message} onInput={(e) => setMessage(e.currentTarget.value)} disabled={busy} />
          </label>
          <label>
            Your name (optional)
            <input maxLength={MAX_FROM} value={from} onInput={(e) => setFrom(e.currentTarget.value)} disabled={busy} placeholder="Anonymous" />
          </label>
        </>
      )}
      {takesMessages && compact && (
        <input maxLength={MAX_TEXT} value={message} onInput={(e) => setMessage(e.currentTarget.value)} disabled={busy} placeholder="Message (optional)" />
      )}
      {hasMessage && bytesLeft < 0 && <p className="text-warn">Too long by {-bytesLeft} bytes: the end will be cut.</p>}
      {hasMessage && (
        <p className="text-ui text-muted">
          Your message is encrypted so only the creator can read it, and stored on chain with the tip: it cannot be deleted.
        </p>
      )}
      {!wallets.length ? (
        compact ? (
          <a className="btn" href={`/p#${props.token}`} target="_blank" rel="noreferrer">Open to tip with your wallet</a>
        ) : (
          <p className="text-warn">Open this page in a browser with a wallet (MetaMask, Rabby, …) or in your wallet app's browser to tip.</p>
        )
      ) : (
        wallets.map((w) => (
          <button key={w.uid} onClick={() => submit(w)} disabled={busy || !(Number(value) > 0)}>
            {busy ? 'Working…' : `Tip ${value} ${symbol}${wallets.length > 1 ? ` with ${w.name}` : ''}`}
          </button>
        ))
      )}
      {step && (
        <ul className="steps">
          {STEPS.map((s) => (
            <li key={s.key} className={at(step) > at(s.key) ? 'done' : at(step) === at(s.key) ? 'current' : ''}>{s.label}</li>
          ))}
        </ul>
      )}
      {pendingNote}
      {error && <p className="text-bad">{error}</p>}
      <p className="text-ui text-muted">Who receives this is hidden on chain. Your address and the amount are public, as with any transfer.</p>
    </div>
  );
}

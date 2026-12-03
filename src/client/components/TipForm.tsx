import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Hex } from 'viem';
import type { Profile } from '../../shared/profile';
import { MAX_FROM, MAX_MESSAGE_BYTES, MAX_TEXT, messageBytes, sealTipMessage } from '../../shared/seal';
import type { Connector } from 'wagmi';
import { chainById, connectWallet, useWallets } from '../lib/eth';
import { type TipStep, type Token, errorText, payingSymbol, sendTip, tokenKey, tokenLabel, tokensOf, warmTipper } from '../lib/zerc20';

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
  /** Presets that replace the profile's, as a widget's `amounts` attribute gives them. */
  amounts?: string[];
  /** The token picked first, if the profile takes it. */
  defaultToken?: string;
  /** A heading inside the card, for the widget (outside it, on a transparent frame, it may not read on the page). */
  title?: string;
  onEvent?: (e: TipEvent) => void;
}) {
  const { profile, compact, onEvent } = props;
  const presets = props.amounts ?? profile.amounts;
  const [tokens, setTokens] = useState<Token[]>([]);
  const [tokenK, setTokenK] = useState(
    props.defaultToken && profile.tokens.includes(props.defaultToken) ? props.defaultToken : (profile.tokens[0] ?? ''),
  );
  const [amount, setAmount] = useState(presets[0] ?? '');
  const [custom, setCustom] = useState(false);
  const [message, setMessage] = useState('');
  const [from, setFrom] = useState('');
  const [step, setStep] = useState<TipStep | null>(null);
  const [error, setError] = useState('');
  const [tx, setTx] = useState<{ hash: Hex; chainId: bigint } | null>(null);
  const [loadError, setLoadError] = useState('');
  const wallets = useWallets();

  useEffect(() => {
    warmTipper();
    tokensOf(profile.tokens).then(setTokens, (e) => setLoadError(errorText(e)));
  }, [profile.tokens]);

  const token = useMemo(() => tokens.find((t) => tokenKey(t) === tokenK) ?? tokens[0], [tokens, tokenK]);
  const busy = step !== null && step !== 'done';
  const takesMessages = !!profile.msgKey;
  const hasMessage = takesMessages && (message.trim() || from.trim());
  const bytesLeft = MAX_MESSAGE_BYTES - messageBytes({ text: message.trim(), from: from.trim() });

  async function submit(wallet: Connector) {
    if (!token) return;
    setError('');
    setTx(null);
    onEvent?.({ type: 'donut:submitted' });
    try {
      const sealed = hasMessage ? sealTipMessage({ text: message.trim(), from: from.trim() }, profile.msgKey) : undefined;
      const wc = await connectWallet(wallet);
      const hash = await sendTip({ wc, creator: profile.address, token, amount, message: sealed, onStep: setStep });
      setTx({ hash, chainId: token.chainId });
      onEvent?.({ type: 'donut:confirmed' });
    } catch (e) {
      setStep(null);
      setError(errorText(e));
      onEvent?.({ type: 'donut:failed' });
    }
  }

  if (loadError) return <p className="text-bad">Could not reach zERC20: {loadError}</p>;
  if (!tokens.length) return <p className="text-ui text-muted">Loading…</p>;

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

  return (
    <div className="card">
      {props.title && <p className="font-semibold">{props.title}</p>}
      {tokens.length > 1 && (
        <label>
          Pay with
          <select value={token ? tokenKey(token) : ''} onChange={(e) => setTokenK(e.currentTarget.value)} disabled={busy}>
            {tokens.map((t) => (
              <option key={tokenKey(t)} value={tokenKey(t)}>{tokenLabel(t)}</option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((a) => (
          <button key={a} className="chip" aria-pressed={!custom && amount === a} disabled={busy} onClick={() => { setCustom(false); setAmount(a); }}>
            {a} {token && payingSymbol(token)}
          </button>
        ))}
        <button className="chip" aria-pressed={custom} disabled={busy} onClick={() => setCustom(true)}>Other</button>
      </div>
      {custom && (
        <label>
          Amount
          <input inputMode="decimal" value={amount} onInput={(e) => setAmount(e.currentTarget.value)} disabled={busy} />
          <span className="text-ui text-warn">An unusual amount is easier to match on chain than a preset one.</span>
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
          <a className="btn primary" href={`/p#${props.token}`} target="_blank" rel="noreferrer">Open to tip with your wallet</a>
        ) : (
          <p className="text-warn">Open this page in a browser with a wallet (MetaMask, Rabby, …) or in your wallet app's browser to tip.</p>
        )
      ) : (
        wallets.map((w) => (
          <button key={w.uid} className="primary" onClick={() => submit(w)} disabled={busy || !amount || !(Number(amount) > 0)}>
            {busy ? 'Working…' : `Tip ${amount} ${token ? payingSymbol(token) : ''}${wallets.length > 1 ? ` with ${w.name}` : ''}`}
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
      {error && <p className="text-bad">{error}</p>}
      <p className="text-ui text-muted">Who receives this is hidden on chain. Your address and the amount are public, as with any transfer.</p>
    </div>
  );
}

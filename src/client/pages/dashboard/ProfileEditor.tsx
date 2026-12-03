import { useState } from 'preact/hooks';
import { type Profile, encodePayload, makeToken, profileMessage, validateProfile } from '../../../shared/profile';
import type { Wc } from '../../lib/eth';
import { type CreatorSession, errorText, tokenKey, tokenLabel } from '../../lib/zerc20';

type Draft = Omit<Profile, 'address' | 'msgKey'> & { messages: boolean };

const draftKey = (address: string) => `donut:draft:${address.toLowerCase()}`;
const linkKey = (address: string) => `donut:link:${address.toLowerCase()}`;

/** The last link this browser made for `address`, to show again on the next visit. */
export const savedLink = (address: string) => localStorage.getItem(linkKey(address));

/** Edits the profile here, in this browser only, and signs it into a link: nothing is sent to a server. */
export function ProfileEditor(props: {
  session: CreatorSession;
  wc: Wc;
  onLink: (token: string, profile: Profile) => void;
}) {
  const { session, wc } = props;
  const tokens = session.wallet.tokens();
  const [d, setD] = useState<Draft>(() => {
    const saved = localStorage.getItem(draftKey(session.address));
    if (saved) return JSON.parse(saved);
    return {
      name: '',
      bio: '',
      avatarUrl: '',
      tokens: tokens.filter((t) => /USDC|JPYC/.test(t.symbol)).slice(0, 2).map(tokenKey),
      amounts: ['1', '3', '5', '10'],
      messages: true,
    };
  });
  const [amountsText, setAmountsText] = useState(d.amounts.join(', '));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const toggle = (k: string) => set('tokens', d.tokens.includes(k) ? d.tokens.filter((x) => x !== k) : [...d.tokens, k]);

  async function sign() {
    const draft = { ...d, amounts: amountsText.split(',').map((a) => a.trim()).filter(Boolean) };
    const profile: Profile = {
      address: session.address,
      name: draft.name.trim(),
      bio: draft.bio.trim(),
      avatarUrl: draft.avatarUrl.trim(),
      tokens: draft.tokens,
      amounts: draft.amounts,
      msgKey: draft.messages ? session.msgKey.publicKey : '',
    };
    const errors = validateProfile(profile);
    if (errors.length) return setMsg({ ok: false, text: errors.join(' · ') });
    setBusy(true);
    setMsg(null);
    try {
      localStorage.setItem(draftKey(session.address), JSON.stringify(draft));
      const payload = encodePayload(profile);
      const signature = await wc.signMessage({ account: session.address, message: profileMessage(payload) });
      const token = makeToken(payload, signature);
      localStorage.setItem(linkKey(session.address), token);
      props.onLink(token, profile);
      setMsg({ ok: true, text: 'Link ready below.' });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2>Your tip page</h2>
      <label>Name<input value={d.name} maxLength={60} onInput={(e) => set('name', e.currentTarget.value)} /></label>
      <label>Bio<textarea rows={2} maxLength={280} value={d.bio} onInput={(e) => set('bio', e.currentTarget.value)} /></label>
      <label>Avatar URL (https)<input value={d.avatarUrl} onInput={(e) => set('avatarUrl', e.currentTarget.value)} /></label>
      <div>
        <p className="text-ui text-muted">Accept (the first is the default)</p>
        <div className="flex flex-wrap items-center gap-2">
          {tokens.map((t) => (
            <button key={tokenKey(t)} className="chip" aria-pressed={d.tokens.includes(tokenKey(t))} onClick={() => toggle(tokenKey(t))}>
              {tokenLabel(t)}
            </button>
          ))}
        </div>
      </div>
      <label>
        Preset amounts (comma separated)
        <input value={amountsText} onInput={(e) => setAmountsText(e.currentTarget.value)} />
        <span className="text-ui text-muted">Round presets make tips harder to tell apart on chain.</span>
      </label>
      <label className="flex flex-wrap items-center gap-2">
        <input type="checkbox" className="w-auto" checked={d.messages} onChange={(e) => set('messages', e.currentTarget.checked)} />
        Take messages with tips (encrypted to you, on chain)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button className="primary" onClick={sign} disabled={busy}>{busy ? 'Sign in your wallet…' : 'Sign and make my link'}</button>
        {msg && <span className={msg.ok ? 'text-good' : 'text-bad'}>{msg.text}</span>}
      </div>
      <p className="text-ui text-muted">Nothing is sent to a server: your page is the signed link itself.</p>
    </section>
  );
}

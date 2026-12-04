import { useEffect, useRef, useState } from 'preact/hooks';
import type { Connector } from 'wagmi';
import { type Profile, encodePayload, makeToken, profileMessage, readToken, validateProfile } from '../../shared/profile';
import { type AccountKind, AccountChoice } from '../components/AccountChoice';
import { SiteFooter } from '../components/SiteFooter';
import { DEMO_PROFILE, EXAMPLE_NAME, EXAMPLE_ORIGIN, EXAMPLE_TOKEN } from '../demo';
import { connectWallet, useWallets } from '../lib/eth';
import { tokenFromHash } from '../lib/useProfile';
import { CHAIN_NAMES, type Token, acceptedTokens, errorText, openCreator, openPasskeyCreator, tokenKey } from '../lib/zerc20';
import { HowItWorks } from './landing/HowItWorks';
import { DEFAULT_LOOK, type Look } from './maker/look';
import { LookFields } from './maker/LookFields';
import { Preview } from './maker/Preview';
import { AcceptsFields, type Draft, EMPTY_DRAFT, PageFields, differs, draftOf } from './maker/ProfileFields';
import { Result } from './maker/Result';
import { Step } from './maker/Step';

/** One chain of each asset, in the network's order: a first visit's choice. */
/** The example's button can only take tips on its own site; elsewhere the testnet sample stands in. */
const exampleHere = !!EXAMPLE_TOKEN && typeof location !== 'undefined' && location.origin === EXAMPLE_ORIGIN;

const firstOfEach = (tokens: Token[]) => [...new Map(tokens.map((t) => [t.symbol, tokenKey(t)] as const).reverse()).values()].reverse();

/** The whole setup on one page: type a name, style the button, sign, paste. `/#<token>` opens a link made before, so
 * the same page edits and restyles it. Nothing is kept on a server: the signed link is the page. */
export function Landing() {
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [signed, setSigned] = useState<{ token: string; profile: Profile } | null>(null);
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  // A passkey made just now has no backup yet: the Sign step points to it.
  const [newPasskey, setNewPasskey] = useState(false);
  const wallets = useWallets();
  // Until the creator picks, an installed wallet is the default; without one, a passkey.
  const [choice, setKind] = useState<AccountKind | null>(null);
  const kind = choice ?? (wallets.length ? 'browser' : 'passkey');
  const signedToken = useRef('');
  // A link opened from the address bar is already signed: it starts at its code.
  const [step, setStep] = useState<1 | 2 | 3 | 4>(tokenFromHash() ? 4 : 1);

  // `/#how-it-works` (the other pages' footer): the section renders after the browser looked for it.
  useEffect(() => {
    if (location.hash && !tokenFromHash()) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  // `/#<token>` opens that link for editing, also when only the fragment changes (no reload).
  useEffect(() => {
    const open = () => {
      const token = tokenFromHash();
      if (!token || token === signedToken.current) return;
      readToken(token).then(
        (profile) => {
          signedToken.current = token;
          setSigned({ token, profile });
          setDraft(draftOf(profile));
          setStep(4);
          setError('');
        },
        () => setError('The link in this address is not a valid donut link.'),
      );
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  useEffect(() => {
    acceptedTokens().then(
      (all) => {
        setTokens(all);
        // A first visit takes one chain of each; a link's own list replaces them (or is already there).
        setDraft((d) => (d.tokens.length ? d : { ...d, tokens: firstOfEach(all) }));
      },
      (e) => setError(errorText(e)),
    );
  }, []);

  async function sign(wallet: Connector | 'passkey' | 'create-passkey') {
    setError('');
    let session: Awaited<ReturnType<typeof openCreator>> | null = null;
    try {
      if (typeof wallet === 'string') {
        setStatus(wallet === 'create-passkey' ? 'Create your passkey…' : 'Unlock with your passkey…');
        session = await openPasskeyCreator(wallet === 'create-passkey');
      } else {
        setStatus('Connecting your wallet…');
        const wc = await connectWallet(wallet);
        setStatus('Sign once to set up your private account (this signature never leaves this device)…');
        session = await openCreator(wc);
      }
      const profile: Profile = {
        address: session.address,
        name: draft.name.trim(),
        bio: draft.bio.trim(),
        avatarUrl: draft.avatarUrl.trim(),
        tokens: draft.tokens,
        msgKey: draft.messages ? session.msgKey.publicKey : '',
      };
      const errors = validateProfile(profile);
      if (errors.length) throw new Error(errors.join(' · '));
      setStatus('Sign your link…');
      const payload = encodePayload(profile);
      const message = profileMessage(payload);
      const signature = await session.signMessage(message);
      const token = makeToken(payload, signature);
      // The address bar now holds the link: a bookmark or a reload comes back to it.
      history.replaceState(null, '', `/#${token}`);
      signedToken.current = token;
      setSigned({ token, profile });
      if (wallet === 'create-passkey') setNewPasskey(true);
      setStatus('');
    } catch (e) {
      setStatus('');
      setError(errorText(e));
    } finally {
      void session?.wallet.close();
    }
  }

  const changed = !signed || differs(draft, signed.profile);
  const chosen = (tokens ?? []).filter((t) => draft.tokens.includes(tokenKey(t)));
  const bySymbol = new Map<string, string[]>();
  for (const t of chosen) bySymbol.set(t.symbol, [...(bySymbol.get(t.symbol) ?? []), CHAIN_NAMES[String(t.chainId)] ?? String(t.chainId)]);
  const acceptsSummary = [...[...bySymbol].map(([sym, chains]) => `${sym}: ${chains.join(', ')}`), draft.messages ? 'Messages' : ''].filter(Boolean).join(' · ');
  const pageSummary = [draft.name.trim() || 'Anonymous creator', draft.bio.trim() && 'bio', draft.avatarUrl.trim() && 'avatar'].filter(Boolean).join(' · ');
  const lookSummary = look.kind === 'donut-button' ? `Button · ${look.label || 'icon only'}` : 'Inline form';

  return (
    // A column at least as tall as the window, so the footer sits at its foot even when the page is short.
    <main className="flex min-h-dvh flex-col pb-0">
      <div className="grid justify-items-center gap-4 pt-8 pb-3 text-center">
        <img src="/donut.svg" alt="" width={80} height={80} />
        <div className="grid gap-1">
          <h1 className="text-4xl">Buy me a donut</h1>
          <p className="text-ui text-muted">Private tips, one link away. Put a tip button on your site, or share a link. Who gets paid stays hidden on chain.</p>
        </div>
      </div>
      {/* Stays in view while the steps below scroll, so every change shows on the button at once. */}
      <div className="sticky top-0 z-10 -mx-4 grid justify-items-center gap-1.5 bg-bg/95 px-4 py-3">
        <Preview look={look} token={signed?.token ?? (exampleHere ? EXAMPLE_TOKEN : DEMO_PROFILE)} />
        <p className="text-badge text-muted">
          {signed ? 'Your button. Try it.' : exampleHere ? `Try it: ${EXAMPLE_NAME}'s button.` : 'Try it: a sample on testnet.'}
          {!signed && EXAMPLE_TOKEN && (
            <>
              {' '}
              <a href={`${EXAMPLE_ORIGIN}/p#${EXAMPLE_TOKEN}`} target={exampleHere ? undefined : '_blank'} rel="noreferrer" className="text-fg">
                See {EXAMPLE_NAME}'s page{exampleHere ? '' : ' ↗'}
              </a>
            </>
          )}
        </p>
      </div>

      <section aria-labelledby="maker-title" className="pt-4">
        <h2 id="maker-title" className="pb-3 text-lg">{signed ? 'Your tip page and button' : 'Make your tip page and button'}</h2>
        <Step n={1} title="Accepts" icon={<span aria-hidden="true">🏛️</span>} hint="The tokens and chains you take, and whether tippers can add a message." summary={acceptsSummary} open={step === 1} done={step > 1 || !!signed} onOpen={() => setStep(1)}>
          <AcceptsFields draft={draft} setDraft={setDraft} tokens={tokens} />
          <NextButton onClick={() => setStep(2)} disabled={!draft.tokens.length} />
        </Step>
        <Step n={2} title="Customize page" icon={<span aria-hidden="true">👤</span>} hint="Who tippers see on your tip page. The name also titles the tip form. All optional." summary={pageSummary} open={step === 2} done={step > 2 || !!signed} onOpen={() => setStep(2)}>
          <PageFields draft={draft} setDraft={setDraft} />
          <NextButton onClick={() => setStep(3)} />
        </Step>
        <Step n={3} title="Customize button" icon={<span aria-hidden="true">🎨</span>} hint="How the button or inline form looks on your site. Not signed: change it any time." summary={lookSummary} open={step === 3} done={step > 3 || !!signed} onOpen={() => setStep(3)}>
          <LookFields look={look} setLook={setLook} />
          <NextButton onClick={() => setStep(4)} />
        </Step>
        <Step n={4} title={signed && !changed ? 'Your link and code' : 'Finalize'} icon={<span aria-hidden="true">✍️</span>} summary={signed && !changed ? 'Signed' : ''} open={step === 4} done={!!signed && !changed} onOpen={() => setStep(4)}>
          {changed && (
            <div className="grid gap-2">
              {signed && <p className="text-ui text-warn">Sign again to put your changes in the link.</p>}
              <AccountChoice value={kind} onChange={setKind} />
              <div className="flex flex-wrap items-center gap-2">
                {kind === 'browser' ? (
                  wallets.length ? (
                    wallets.map((w) => (
                      <button key={w.uid} onClick={() => sign(w)} disabled={!!status || !draft.tokens.length}>
                        {wallets.length > 1 ? `Sign with ${w.name}` : 'Sign with your wallet'}
                      </button>
                    ))
                  ) : (
                    <p className="text-ui text-warn">No browser wallet found. Install one, or use a passkey.</p>
                  )
                ) : (
                  <>
                    <button onClick={() => sign('passkey')} disabled={!!status || !draft.tokens.length}>Sign with passkey</button>
                    <button className="chip" onClick={() => sign('create-passkey')} disabled={!!status || !draft.tokens.length}>
                      New passkey
                    </button>
                  </>
                )}
              </div>
              <p className="text-ui text-muted">This account receives the tips. Open your dashboard with it to withdraw.</p>
            </div>
          )}
          {status && <p className="text-ui text-muted">{status}</p>}
          {error && <p className="text-bad">{error}</p>}
          {signed && newPasskey && (
            <p className="text-ui text-warn">
              🔐 Your passkey works only on {location.hostname}. <a href="/dashboard">Back up its recovery phrase</a> to keep access to your tips.
            </p>
          )}
          {signed && <Result profile={signed.profile} token={signed.token} look={look} />}
        </Step>
      </section>

      <HowItWorks />

      <SiteFooter here="home" />
    </main>
  );
}

/** To the next step: small, at the step's right edge. */
function NextButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="inline-flex items-center gap-1 justify-self-end px-3 py-1 text-ui">
      Next
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    </button>
  );
}

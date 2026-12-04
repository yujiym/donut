import { SealCheck } from '../components/SealCheck';
import { useState } from 'preact/hooks';
import { Loading } from '../components/Loading';
import { TipForm } from '../components/TipForm';
import type { Profile } from '../../shared/profile';
import { useProfile } from '../lib/useProfile';
import { accountId } from '../lib/zerc20';

export function TipPage() {
  const { token, profile, error } = useProfile();
  if (error) return <main><p className="text-bad">{error}</p><p className="text-ui text-muted"><a href="/">donut</a></p></main>;
  if (!profile) return <main><Loading /></main>;
  document.title = profile.name ? `Buy ${profile.name} a donut` : 'Buy me a donut';
  const name = profile.name || 'this creator';
  return (
    <main className="flex min-h-dvh max-w-[880px] flex-col gap-0 px-5 pt-10 pb-6 max-sm:pt-6">
      <header className="flex items-center gap-4">
        <Avatar profile={profile} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl">{profile.name || 'Anonymous creator'}</h1>
          <p className="mt-1.5 text-ui text-muted" title={`signed by ${profile.address}\nzERC20 ID ${accountId(profile.address)}`}>
            <SealCheck className="text-good" /> Signed by {profile.address.slice(0, 6)}…{profile.address.slice(-4)}
          </p>
        </div>
        <ShareButton title={document.title} />
      </header>

      <div className="mt-7 grid items-start gap-10 max-sm:mt-4 max-sm:gap-5 sm:grid-cols-2">
        {profile.bio ? <p className="leading-relaxed whitespace-pre-line">{profile.bio}</p> : <div className="max-sm:hidden" />}
        <TipForm profile={profile} token={token} />
      </div>

      <footer className="mt-auto grid justify-items-center gap-2.5 pt-12 text-badge text-muted max-sm:pt-8">
        <a
          href="/"
          title="Make your own"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-1.5 pr-3.5 pl-4 text-ui text-fg no-underline"
        >
          Made with <img src="/donut.svg" alt="donut" className="h-[22px]" />
        </a>
        <ul className="m-0 flex list-none flex-wrap justify-center p-0 max-sm:flex-col max-sm:items-center sm:[&>li+li]:before:mx-2 sm:[&>li+li]:before:content-['·']">
          <li>Recipient hidden on chain</li>
          {profile.msgKey && <li>Messages only {name} can read</li>}
          <li>No account needed</li>
        </ul>
      </footer>
    </main>
  );
}

/** The creator's picture, or the donut when the link has none. */
function Avatar({ profile }: { profile: Profile }) {
  const box = 'size-24 shrink-0 rounded-full max-sm:size-[76px]';
  return profile.avatarUrl ? (
    <img className={`${box} border-2 border-line object-cover`} src={profile.avatarUrl} alt="" />
  ) : (
    // Padding in % follows the header's width, not the circle's: size the logo inside a box instead.
    <span className={`${box} grid place-items-center bg-card`}>
      <img className="w-[62%]" src="/donut.svg" alt="" />
    </span>
  );
}

/** The system share sheet where there is one, else the link copied. */
function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = location.href;
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button
      onClick={share}
      aria-label={copied ? 'Link copied' : 'Share'}
      title={copied ? 'Link copied' : 'Share'}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-transparent p-0 text-fg"
    >
      {copied ? (
        <span aria-hidden="true">✓</span>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="m7 8 5-5 5 5" />
          <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
        </svg>
      )}
    </button>
  );
}

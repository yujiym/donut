import { ProfileHeader } from '../components/ProfileHeader';
import { TipForm } from '../components/TipForm';
import { useProfile } from '../lib/useProfile';

export function TipPage() {
  const { token, profile, error } = useProfile();
  if (error) return <main><p className="text-bad">{error}</p><p className="text-ui text-muted"><a href="/">donut</a></p></main>;
  if (!profile) return <main><p className="text-ui text-muted">Loading…</p></main>;
  document.title = `Tip ${profile.name || 'a creator'} privately`;
  return (
    <main>
      <ProfileHeader profile={profile} />
      <TipForm profile={profile} token={token} />
      <p className="text-center text-ui text-muted">
        Private tips with <a href="https://zerc20.io" target="_blank" rel="noreferrer">zERC20</a> · <a href="/dashboard">Get your own</a>
      </p>
    </main>
  );
}

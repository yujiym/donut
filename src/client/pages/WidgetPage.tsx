import { useProfile } from '../lib/useProfile';
import { WidgetBuilder } from './dashboard/WidgetBuilder';

/** The widget builder for a tip link, open to anyone: designing a button needs no wallet. */
export function WidgetPage() {
  const { token, profile, error } = useProfile();
  if (error) return <main><p className="text-bad">{error}</p></main>;
  if (!profile) return <main><p className="text-ui text-muted">Loading…</p></main>;
  return (
    <main>
      <p className="text-ui text-muted"><a href={`/p#${token}`}>{profile.name || 'Tip page'}</a> · widget builder</p>
      <WidgetBuilder profile={profile} token={token} />
    </main>
  );
}

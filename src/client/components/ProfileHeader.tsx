import type { Profile } from '../../shared/profile';
import { accountId } from '../lib/zerc20';

export function ProfileHeader({ profile }: { profile: Profile }) {
  const id = accountId(profile.address);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {profile.avatarUrl ? <img className="size-16 rounded-full bg-line object-cover" src={profile.avatarUrl} alt="" /> : <div className="size-16 rounded-full bg-line object-cover" />}
      <div className="flex-1">
        <h1 className="text-[1.4rem]">{profile.name || 'Anonymous creator'}</h1>
        <p className="text-ui text-muted" title={`${id}\nsigned by ${profile.address}`}>
          <span className="text-good">✓</span> signed by {profile.address.slice(0, 6)}…{profile.address.slice(-4)} · {id.slice(0, 12)}…{id.slice(-6)}
        </p>
        {profile.bio && <p className="mt-1.5">{profile.bio}</p>}
      </div>
    </div>
  );
}

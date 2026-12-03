import { useEffect, useState } from 'preact/hooks';
import { type Profile, ProfileError, readToken } from '../../shared/profile';

/** The profile token in the URL's fragment (`#<token>`): the server never sees it. */
export const tokenFromHash = () => decodeURIComponent(location.hash.replace(/^#/, ''));

export function useProfile() {
  const [token, setToken] = useState(tokenFromHash);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const onHash = () => setToken(tokenFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    setProfile(null);
    setError('');
    if (!token) return setError('This link has no tip page in it.');
    readToken(token).then(setProfile, (e) => setError(e instanceof ProfileError ? e.message : String(e)));
  }, [token]);

  return { token, profile, error };
}

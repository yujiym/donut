import { useEffect, useState } from 'preact/hooks';
import { MIN_TOKEN_LENGTH, type Profile, ProfileError, readToken } from '../../shared/profile';

/** The profile token in the URL's fragment (`#<token>`): the server never sees it. `#how-it-works` is a section. */
export function tokenFromHash(): string {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  return h.length >= MIN_TOKEN_LENGTH ? h : '';
}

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

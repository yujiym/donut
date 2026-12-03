import { useEffect, useMemo, useRef } from 'preact/hooks';
import { Loading } from '../components/Loading';
import { type TipEvent, TipForm } from '../components/TipForm';
import { applyEmbedTheme } from '../lib/embedTheme';
import { useProfile } from '../lib/useProfile';

/** The widget inside the iframe `w.js` makes. It tells the page its height and what happened, never the amount. */
export function Embed() {
  const { token, profile, error } = useProfile();
  const ref = useRef<HTMLDivElement>(null);
  const params = new URLSearchParams(location.search);
  const options = useMemo(() => applyEmbedTheme(params), []);
  const hideTitle = params.get('title') === '0';
  const bare = params.get('bare') === '1';
  const post = (data: object) => window.parent !== window && window.parent.postMessage({ source: 'donut', ...data }, '*');

  useEffect(() => {
    document.documentElement.classList.add('embed');
    if (bare) document.documentElement.classList.add('bare');
    const el = ref.current;
    if (!el) return;
    // The content's own height: the document's scrollHeight never drops below the frame's, so it could only grow.
    const ro = new ResizeObserver(() => post({ type: 'donut:resize', height: Math.ceil(el.getBoundingClientRect().height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [profile, error]);

  return (
    <div ref={ref} className={bare ? 'p-0' : 'p-1'}>
      {error && <p className="p-3 text-bad">{error}</p>}
      {!profile && !error && <Loading />}
      {profile && (
        <TipForm
          profile={profile}
          token={token}
          title={hideTitle ? undefined : `Tip ${profile.name || 'this creator'} privately`}
          compact
          amounts={options.amounts}
          defaultToken={options.token}
          onEvent={(e: TipEvent) => post(e)}
        />
      )}
    </div>
  );
}

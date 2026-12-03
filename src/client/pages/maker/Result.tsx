import type { Profile } from '../../../shared/profile';
import { Snippet } from '../../components/Snippet';
import { type Look, embedSnippet } from './look';

/** Everything a signed link gives: the link, the embed code with the current look, and the other ways to share it. */
export function Result({ profile, token, look }: { profile: Profile; token: string; look: Look }) {
  const o = location.origin;
  const link = `${o}/p#${token}`;
  const badgeText = encodeURIComponent(profile.name || 'privately');
  return (
    <div className="grid gap-3">
      <Snippet label="Paste into your site" text={embedSnippet(look, token)} />
      <Snippet label="Or share the link" text={link} />
      <p className="text-ui text-muted">
        Your page lives in this link: there is no account on our side. Bookmark this page to change it later; old links keep
        showing what they said when you signed them. Tips you receive are on your <a href="/dashboard">dashboard</a>.
      </p>
      <details>
        <summary className="text-ui text-muted">README badge, plain iframe, CSS</summary>
        <div className="mt-3 grid gap-3">
          <Snippet label="Markdown (GitHub README)" text={`[![Tip privately](${o}/badge.svg?text=${badgeText})](${link})`} />
          <img src={`/badge.svg?text=${badgeText}`} alt="badge preview" className="justify-self-start" />
          <Snippet label="iframe (no script)" text={`<iframe src="${o}/embed#${token}" width="380" height="340" style="border:0" title="Tip privately"></iframe>`} />
          <pre>{`donut-button {
  --donut-color: #e11d48;      /* used when no color attribute */
  --donut-text-color: #fff;
  --donut-radius: 8px;
  --donut-font: "Inter", sans-serif;
  --donut-shadow: none;
}
donut-button::part(button) { letter-spacing: .02em; }
donut-button::part(icon)   { transform: rotate(-8deg); }

document.querySelector('donut-button')
  .addEventListener('donut', (e) => console.log(e.detail.type)); // donut:submitted | donut:confirmed | donut:failed`}</pre>
        </div>
      </details>
    </div>
  );
}

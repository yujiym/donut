import type { Profile } from '../../../shared/profile';
import { Snippet } from './Snippet';
import { WidgetBuilder } from './WidgetBuilder';

export function Share({ profile, token }: { profile: Profile; token: string }) {
  const o = location.origin;
  const link = `${o}/p#${token}`;
  const badgeText = encodeURIComponent(profile.name || 'privately');
  return (
    <>
      <section className="card">
        <h2>Share</h2>
        <p className="text-ui text-muted">
          Your page lives in this link: there is no account on our side. Making a new link (after an edit) does not break
          old ones; they keep showing what they said when you signed them.
        </p>
        <Snippet label="Link" text={link} />
        <Snippet label="Markdown (GitHub README)" text={`[![Tip privately](${o}/badge.svg?text=${badgeText})](${link})`} />
        <img src={`/badge.svg?text=${badgeText}`} alt="badge preview" className="justify-self-start" />
        <details>
          <summary className="text-ui text-muted">Plain iframe (no script)</summary>
          <Snippet label="iframe" text={`<iframe src="${o}/embed#${token}" width="380" height="340" style="border:0" title="Tip privately"></iframe>`} />
        </details>
      </section>
      <WidgetBuilder profile={profile} token={token} />
    </>
  );
}

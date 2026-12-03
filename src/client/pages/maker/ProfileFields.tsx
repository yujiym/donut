import type { Dispatch, StateUpdater } from 'preact/hooks';
import type { Profile } from '../../../shared/profile';
import type { Token } from '../../lib/zerc20';
import { TokenPicker } from './TokenPicker';

/** What the creator types: it goes into the link and is signed with it. */
export interface Draft {
  name: string;
  bio: string;
  avatarUrl: string;
  tokens: string[];
  amountsText: string;
  messages: boolean;
}

export const EMPTY_DRAFT: Draft = { name: '', bio: '', avatarUrl: '', tokens: [], amountsText: '1, 3, 5, 10', messages: true };

export const draftOf = (p: Profile): Draft => ({
  name: p.name,
  bio: p.bio,
  avatarUrl: p.avatarUrl,
  tokens: p.tokens,
  amountsText: p.amounts.join(', '),
  messages: !!p.msgKey,
});

export const amountsOf = (d: Draft) => d.amountsText.split(',').map((a) => a.trim()).filter(Boolean);

/** Whether `d` says something `p` does not: the link has to be signed again to carry it. */
export const differs = (d: Draft, p: Profile) =>
  JSON.stringify({ ...draftOf(p), amountsText: p.amounts.join(',') }) !==
  JSON.stringify({ ...d, name: d.name.trim(), bio: d.bio.trim(), avatarUrl: d.avatarUrl.trim(), amountsText: amountsOf(d).join(',') });

/** `moreOpen`: open "More" from the start, for a link that already says something there. */
export function ProfileFields(props: { draft: Draft; setDraft: Dispatch<StateUpdater<Draft>>; tokens: Token[] | null; moreOpen: boolean }) {
  const { draft: d, setDraft, tokens } = props;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3">
      {tokens === null ? <p className="text-ui text-muted">Loading…</p> : <TokenPicker tokens={tokens} value={d.tokens} onChange={(v) => set('tokens', v)} />}
      <details open={props.moreOpen}>
        <summary className="text-ui text-muted">📝 More: name, bio, avatar, amounts, messages</summary>
        <div className="mt-3 grid gap-3">
        <label>Name<input value={d.name} maxLength={60} onInput={(e) => set('name', e.currentTarget.value)} placeholder="Anonymous creator" /></label>
          <label>Bio<textarea rows={2} maxLength={280} value={d.bio} onInput={(e) => set('bio', e.currentTarget.value)} /></label>
          <label>Avatar URL (https)<input value={d.avatarUrl} onInput={(e) => set('avatarUrl', e.currentTarget.value)} /></label>
          <label>
            Preset amounts (comma separated)
            <input value={d.amountsText} onInput={(e) => set('amountsText', e.currentTarget.value)} />
            <span className="text-ui text-muted">Round presets make tips harder to tell apart on chain.</span>
          </label>
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" className="w-auto" checked={d.messages} onChange={(e) => set('messages', e.currentTarget.checked)} />
            Take messages with tips (encrypted to you, on chain)
          </label>
        </div>
      </details>
    </div>
  );
}

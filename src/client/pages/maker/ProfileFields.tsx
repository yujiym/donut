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
  messages: boolean;
}

export const EMPTY_DRAFT: Draft = { name: '', bio: '', avatarUrl: '', tokens: [], messages: true };

export const draftOf = (p: Profile): Draft => ({
  name: p.name,
  bio: p.bio,
  avatarUrl: p.avatarUrl,
  tokens: p.tokens,
  messages: !!p.msgKey,
});

/** Whether `d` says something `p` does not: the link has to be signed again to carry it. */
export const differs = (d: Draft, p: Profile) =>
  JSON.stringify(draftOf(p)) !== JSON.stringify({ ...d, name: d.name.trim(), bio: d.bio.trim(), avatarUrl: d.avatarUrl.trim() });

/** `moreOpen`: open "More" from the start, for a link that already says something there. */
export function ProfileFields(props: { draft: Draft; setDraft: Dispatch<StateUpdater<Draft>>; tokens: Token[] | null; moreOpen: boolean }) {
  const { draft: d, setDraft, tokens } = props;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3">
      {tokens === null ? <p className="text-ui text-muted">Loading…</p> : <TokenPicker tokens={tokens} value={d.tokens} onChange={(v) => set('tokens', v)} />}
      <details open={props.moreOpen}>
        <summary className="text-ui text-muted">📝 More: name, bio, avatar, messages</summary>
        <div className="mt-3 grid gap-3">
        <label>Name<input value={d.name} maxLength={60} onInput={(e) => set('name', e.currentTarget.value)} placeholder="Anonymous creator" /></label>
          <label>Bio<textarea rows={2} maxLength={280} value={d.bio} onInput={(e) => set('bio', e.currentTarget.value)} /></label>
          <label>Avatar URL (https)<input value={d.avatarUrl} onInput={(e) => set('avatarUrl', e.currentTarget.value)} /></label>
          <label className="flex flex-wrap items-center gap-2">
            <input type="checkbox" className="w-auto" checked={d.messages} onChange={(e) => set('messages', e.currentTarget.checked)} />
            Take messages with tips (encrypted to you, on chain)
          </label>
        </div>
      </details>
    </div>
  );
}

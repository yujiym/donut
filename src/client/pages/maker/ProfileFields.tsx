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

/** Step 1, Accepts: what the link takes. Messages ride with any tip, from the page, the button's dialog or the inline form. */
export function AcceptsFields(props: { draft: Draft; setDraft: Dispatch<StateUpdater<Draft>>; tokens: Token[] | null }) {
  const { draft: d, setDraft, tokens } = props;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3">
      {tokens === null ? <p className="text-ui text-muted">Loading…</p> : <TokenPicker tokens={tokens} value={d.tokens} onChange={(v) => set('tokens', v)} />}
      {/* The text wraps beside the box, not under it, on a phone. */}
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1 w-auto shrink-0" checked={d.messages} onChange={(e) => set('messages', e.currentTarget.checked)} />
        <span>Take messages with tips (encrypted to you, on chain)</span>
      </label>
    </div>
  );
}

/** Step 2, Customize page: who the tipper sees on the tip page (the tip form, in the dialog or inline, shows the name). */
export function PageFields(props: { draft: Draft; setDraft: Dispatch<StateUpdater<Draft>> }) {
  const { draft: d, setDraft } = props;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((x) => ({ ...x, [k]: v }));
  return (
    <div className="grid gap-3">
      <PagePreview draft={d} />
      <label>Name<input value={d.name} maxLength={60} onInput={(e) => set('name', e.currentTarget.value)} placeholder="Anonymous creator" /></label>
      <label>Bio<textarea rows={2} maxLength={280} value={d.bio} onInput={(e) => set('bio', e.currentTarget.value)} /></label>
      <label>Avatar URL (https)<input value={d.avatarUrl} onInput={(e) => set('avatarUrl', e.currentTarget.value)} placeholder="https://…" /></label>
    </div>
  );
}

/** The tip page's header as the fields stand: a picture, the name, the bio. */
function PagePreview({ draft: d }: { draft: Draft }) {
  const avatar = /^https:\/\/\S+$/.test(d.avatarUrl.trim()) ? d.avatarUrl.trim() : '';
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-card p-3" aria-label="Your tip page header">
      {avatar ? (
        <img className="size-12 shrink-0 rounded-full border border-line object-cover" src={avatar} alt="" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-bg">
          <img className="w-[62%]" src="/donut.svg" alt="" />
        </span>
      )}
      <div className="grid min-w-0">
        <strong className="truncate">{d.name.trim() || 'Anonymous creator'}</strong>
        <span className="truncate text-ui text-muted">{d.bio.trim() || 'Your bio shows here.'}</span>
      </div>
    </div>
  );
}

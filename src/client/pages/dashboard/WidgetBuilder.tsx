import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Profile } from '../../../shared/profile';
import { Snippet } from './Snippet';

type Kind = 'donut-button' | 'donut-widget';

interface Opts {
  kind: Kind;
  label: string;
  icon: string;
  color: string;
  textColor: string;
  size: string;
  radius: string;
  variant: string;
  floating: string;
  theme: string;
  amounts: string;
}

const DEFAULTS: Opts = {
  kind: 'donut-button',
  label: 'Tip privately',
  icon: 'heart',
  color: '#7c3aed',
  textColor: '',
  size: 'md',
  radius: '',
  variant: 'solid',
  floating: '',
  theme: '',
  amounts: '',
};
const ICONS = ['heart', 'coffee', 'zap', 'star', 'gift', 'sparkles', 'lock', 'none'];
const PRESETS = [
  { name: 'Violet', color: '#7c3aed' },
  { name: 'Coffee', color: '#ff813f', icon: 'coffee', label: 'Buy me a coffee' },
  { name: 'Sky', color: '#0ea5e9', icon: 'zap' },
  { name: 'Mint', color: '#10b981', icon: 'sparkles' },
  { name: 'Ink', color: '#111827', icon: 'lock' },
];

/** The element's attributes: only what differs from its defaults, so snippets stay short. */
function attrs(o: Opts, token: string, forPreview: boolean): [string, string][] {
  const a: [string, string][] = [['profile', token]];
  const add = (k: string, v: string, def = '') => v !== def && a.push([k, v]);
  add('color', o.color, '#7c3aed');
  add('text-color', o.textColor);
  add('theme', o.theme);
  add('radius', o.radius);
  if (o.kind === 'donut-button') {
    add('label', o.label, 'Tip privately');
    add('icon', o.icon, 'heart');
    add('size', o.size, 'md');
    add('variant', o.variant, 'solid');
    // A floating preview would pin itself to the dashboard's corner.
    if (!forPreview && o.floating) a.push(['floating', o.floating === 'right' ? '' : o.floating]);
  }
  add('amounts', o.amounts);
  return a;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

let loaded = false;
function loadWidgetScript() {
  if (loaded) return;
  loaded = true;
  const s = document.createElement('script');
  s.src = '/w.js';
  s.async = true;
  document.head.appendChild(s);
}

export function WidgetBuilder({ profile, token }: { profile: Profile; token: string }) {
  const [o, setO] = useState<Opts>(DEFAULTS);
  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setO((x) => ({ ...x, [k]: v }));
  const preview = useRef<HTMLDivElement>(null);
  const [events, setEvents] = useState<string[]>([]);

  useEffect(loadWidgetScript, []);

  useEffect(() => {
    const box = preview.current;
    if (!box) return;
    const el = document.createElement(o.kind);
    for (const [k, v] of attrs(o, token, true)) el.setAttribute(k, v);
    const onTip = (e: Event) => setEvents((x) => [(e as CustomEvent).detail.type, ...x].slice(0, 3));
    el.addEventListener('donut', onTip);
    box.replaceChildren(el);
    return () => el.removeEventListener('donut', onTip);
  }, [o, token]);

  const snippet = useMemo(() => {
    const a = attrs(o, token, false)
      .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${esc(v)}"`))
      .join('');
    return `<script src="${location.origin}/w.js" async></script>\n<${o.kind}${a}></${o.kind}>`;
  }, [o, token]);

  const isButton = o.kind === 'donut-button';
  return (
    <section className="card">
      <h2>Widget</h2>
      <div className="flex flex-wrap items-center gap-2">
        <button className="chip" aria-pressed={isButton} onClick={() => set('kind', 'donut-button')}>Button (opens a dialog)</button>
        <button className="chip" aria-pressed={!isButton} onClick={() => set('kind', 'donut-widget')}>Inline form</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            onClick={() => setO((x) => ({ ...x, color: p.color, icon: p.icon ?? x.icon, label: p.label ?? x.label }))}
            style={{ borderColor: p.color }}
          >
            <span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: p.color }} />
            {p.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
        {isButton && (
          <label>Text<input value={o.label} maxLength={40} onInput={(e) => set('label', e.currentTarget.value)} placeholder="(icon only)" /></label>
        )}
        {isButton && (
          <label>
            Icon
            <select value={ICONS.includes(o.icon) ? o.icon : 'custom'} onChange={(e) => set('icon', e.currentTarget.value === 'custom' ? '🍵' : e.currentTarget.value)}>
              {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
              <option value="custom">emoji / image URL…</option>
            </select>
          </label>
        )}
        {isButton && !ICONS.includes(o.icon) && (
          <label>Emoji or https image<input value={o.icon} onInput={(e) => set('icon', e.currentTarget.value)} /></label>
        )}
        <label>
          Color
          <div className="flex flex-nowrap items-center gap-2">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#7c3aed'} onInput={(e) => set('color', e.currentTarget.value)} className="w-11 p-0.5" />
            <input value={o.color} onInput={(e) => set('color', e.currentTarget.value)} />
          </div>
        </label>
        <label>
          Text color
          <div className="flex flex-nowrap items-center gap-2">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(o.textColor) ? o.textColor : '#ffffff'} onInput={(e) => set('textColor', e.currentTarget.value)} className="w-11 p-0.5" />
            <input value={o.textColor} onInput={(e) => set('textColor', e.currentTarget.value)} placeholder="auto" />
          </div>
        </label>
        {isButton && (
          <label>
            Size
            <select value={o.size} onChange={(e) => set('size', e.currentTarget.value)}>
              {['sm', 'md', 'lg', 'xl'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        )}
        {isButton && (
          <label>
            Style
            <select value={o.variant} onChange={(e) => set('variant', e.currentTarget.value)}>
              <option value="solid">solid</option>
              <option value="outline">outline</option>
              <option value="ghost">ghost</option>
            </select>
          </label>
        )}
        <label>
          Corner radius {o.radius === '' ? '(default)' : `${o.radius}px`}
          <input type="range" min={0} max={isButton ? 40 : 28} value={o.radius === '' ? (isButton ? 40 : 14) : Number(o.radius)} onInput={(e) => set('radius', e.currentTarget.value)} />
        </label>
        <label>
          Theme
          <select value={o.theme} onChange={(e) => set('theme', e.currentTarget.value)}>
            <option value="">auto</option>
            <option value="light">light</option>
            <option value="dark">dark</option>
          </select>
        </label>
        {isButton && (
          <label>
            Position
            <select value={o.floating} onChange={(e) => set('floating', e.currentTarget.value)}>
              <option value="">in the page</option>
              <option value="right">floating, bottom right</option>
              <option value="left">floating, bottom left</option>
            </select>
          </label>
        )}
        <label>Amounts (override)<input value={o.amounts} onInput={(e) => set('amounts', e.currentTarget.value.replace(/\s/g, ''))} placeholder={profile.amounts.join(',')} /></label>
      </div>

      <div className="grid min-h-[90px] place-items-center rounded-card border border-dashed border-line p-5">
        <div ref={preview} className={`grid justify-items-center ${isButton ? 'w-auto' : 'w-full'}`} />
      </div>
      {isButton && o.floating && <p className="text-ui text-muted">The preview stays in place; on your site it floats in the corner.</p>}
      {events.length > 0 && <p className="text-ui text-muted">Events: {events.join(' · ')}</p>}

      <Snippet label="Paste into your site" text={snippet} />
      <details>
        <summary className="text-ui text-muted">Style it from your CSS instead</summary>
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
      </details>
    </section>
  );
}

import type { Dispatch, StateUpdater } from 'preact/hooks';
import type { Look } from './look';

const ICONS = ['donut', 'heart', 'coffee', 'zap', 'star', 'gift', 'sparkles', 'lock', 'none'];
const PRESETS = [
  { name: 'Black', color: '#000000', icon: 'donut', label: 'Buy me a donut!' },
  { name: 'Coffee', color: '#ff813f', icon: 'coffee', label: 'Buy me a coffee' },
  { name: 'Sky', color: '#0ea5e9', icon: 'zap' },
  { name: 'Mint', color: '#10b981', icon: 'sparkles' },
];

/** The look's controls. */
export function LookFields({ look: o, setLook: setO, amountsPlaceholder }: { look: Look; setLook: Dispatch<StateUpdater<Look>>; amountsPlaceholder: string }) {
  const set = <K extends keyof Look>(k: K, v: Look[K]) => setO((x) => ({ ...x, [k]: v }));
  const isButton = o.kind === 'donut-button';
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className="chip" aria-pressed={isButton} onClick={() => set('kind', 'donut-button')}>Button (opens a dialog)</button>
        <button className="chip" aria-pressed={!isButton} onClick={() => set('kind', 'donut-widget')}>Inline form</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            className="chip"
            aria-pressed={o.color === p.color}
            onClick={() => setO((x) => ({ ...x, color: p.color, icon: p.icon ?? x.icon, label: p.label ?? x.label }))}
          >
            <span className="mr-1.5 inline-block size-2.5 rounded-full border border-current" style={{ background: p.color }} />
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
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#000000'} onInput={(e) => set('color', e.currentTarget.value)} className="w-11 p-0.5" />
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
        <label>Amounts (override)<input value={o.amounts} onInput={(e) => set('amounts', e.currentTarget.value.replace(/\s/g, ''))} placeholder={amountsPlaceholder} /></label>
      </div>
    </div>
  );
}

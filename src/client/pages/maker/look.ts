/** How a creator's widget looks: the attributes of `<donut-button>` / `<donut-widget>`. None of it is signed, so it can
 * change without a wallet. */
export type Kind = 'donut-button' | 'donut-widget';

export interface Look {
  kind: Kind;
  label: string;
  icon: string;
  color: string;
  textColor: string;
  size: string;
  radius: string;
  variant: string;
  floating: string;
  amounts: string;
}

export const DEFAULT_LOOK: Look = {
  kind: 'donut-button',
  label: 'Buy me a donut!',
  icon: 'donut',
  color: '#000000',
  textColor: '',
  size: 'md',
  radius: '',
  variant: 'solid',
  floating: '',
  amounts: '',
};

/** The element's attributes: only what differs from its defaults, so snippets stay short. */
export function lookAttrs(o: Look, token: string, forPreview: boolean): [string, string][] {
  const a: [string, string][] = [['profile', token]];
  const add = (k: string, v: string, def = '') => v !== def && a.push([k, v]);
  add('color', o.color, DEFAULT_LOOK.color);
  add('text-color', o.textColor);
  add('radius', o.radius);
  if (o.kind === 'donut-button') {
    add('label', o.label, DEFAULT_LOOK.label);
    add('icon', o.icon, DEFAULT_LOOK.icon);
    add('size', o.size, DEFAULT_LOOK.size);
    add('variant', o.variant, DEFAULT_LOOK.variant);
    // A floating preview would pin itself to the page's corner.
    if (!forPreview && o.floating) a.push(['floating', o.floating === 'right' ? '' : o.floating]);
  }
  add('amounts', o.amounts);
  return a;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** What a creator pastes into their site. */
export function embedSnippet(o: Look, token: string): string {
  const a = lookAttrs(o, token, false)
    .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${esc(v)}"`))
    .join('');
  return `<script src="${location.origin}/w.js" async></script>\n<${o.kind}${a}></${o.kind}>`;
}

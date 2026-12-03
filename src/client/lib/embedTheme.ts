/** Styling the widget's page takes from its URL (`w.js` passes the element's attributes). Each value is checked, so a
 * page embedding the widget can restyle it but not inject CSS. */
export interface EmbedOptions {
  amounts?: string[];
  token?: string;
}

const isColor = (v: string) => v.length <= 64 && CSS.supports('color', v) && !/url\(|var\(|[;{}]/i.test(v);

export function applyEmbedTheme(params: URLSearchParams): EmbedOptions {
  const root = document.documentElement;
  const theme = params.get('theme');
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  const accent = params.get('accent');
  if (accent && isColor(accent)) root.style.setProperty('--primary', accent);
  const accentText = params.get('accentText');
  if (accentText && isColor(accentText)) root.style.setProperty('--primary-fg', accentText);
  const radius = Number(params.get('radius'));
  if (params.has('radius') && Number.isFinite(radius) && radius >= 0 && radius <= 40) {
    root.style.setProperty('--radius', `${radius}px`);
    root.style.setProperty('--radius-sm', `${Math.min(radius, 999)}px`);
  }
  const amounts = params.get('amounts')?.split(',').map((a) => a.trim()).filter((a) => /^\d{1,10}(\.\d{1,6})?$/.test(a) && Number(a) > 0);
  const token = params.get('token') ?? undefined;
  return { amounts: amounts?.length ? amounts.slice(0, 6) : undefined, token: token && /^\d{1,12}:[A-Za-z0-9]{1,16}$/.test(token) ? token : undefined };
}

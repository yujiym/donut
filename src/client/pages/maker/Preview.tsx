import { useEffect, useRef } from 'preact/hooks';
import { loadWidgetScript } from '../../lib/widgetScript';
import { type Look, lookAttrs } from './look';

/** The widget as a site would show it, drawn by the real `w.js`. */
export function Preview({ look, token }: { look: Look; token: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(loadWidgetScript, []);
  useEffect(() => {
    const el = document.createElement(look.kind);
    for (const [k, v] of lookAttrs(look, token, true)) el.setAttribute(k, v);
    box.current?.replaceChildren(el);
  }, [look, token]);
  return <div ref={box} className={`grid justify-items-center ${look.kind === 'donut-button' ? 'w-auto' : 'w-full max-w-sm'}`} />;
}

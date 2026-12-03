import { CHAIN_ICONS, TOKEN_ICONS } from '../../lib/icons';
import { CHAIN_NAMES, type Token, payingSymbol, tokenKey } from '../../lib/zerc20';

/** Which tokens a link takes: one row per asset, a chip per chain. `value` stays in the network's order, so the tip
 * form's default (the first) does not depend on the order of the clicks. */
export function TokenPicker({ tokens, value, onChange }: { tokens: Token[]; value: string[]; onChange: (v: string[]) => void }) {
  const order = tokens.map(tokenKey);
  const set = (keys: string[]) => onChange(order.filter((k) => keys.includes(k)));
  const groups = new Map<string, Token[]>();
  for (const t of tokens) groups.set(payingSymbol(t), [...(groups.get(payingSymbol(t)) ?? []), t]);

  return (
    <div className="grid gap-1">
      {[...groups].map(([symbol, list]) => {
        const keys = list.map(tokenKey);
        // What the creator receives: the zERC20 token (zUSDC), though tippers pay in USDC.
        const name = list[0]!.symbol;
        const any = keys.some((k) => value.includes(k));
        return (
          <div key={symbol} className="flex items-start gap-2 py-1">
            <span className="flex w-24 shrink-0 items-center gap-1.5 font-semibold text-ui">
              <Icon src={TOKEN_ICONS[symbol]} label={symbol} size="size-5" />
              {name}
            </span>
            <div className="flex flex-1 flex-wrap gap-1.5">
              {list.map((t) => {
                const k = tokenKey(t);
                const on = value.includes(k);
                return (
                  <button
                    key={k}
                    className="chip inline-flex items-center gap-1 rounded-full py-0.5 pr-2.5 pl-1 text-badge"
                    aria-pressed={on}
                    aria-label={`${name} on ${CHAIN_NAMES[String(t.chainId)] ?? t.chainId}`}
                    onClick={() => set(on ? value.filter((x) => x !== k) : [...value, k])}
                  >
                    <Icon src={CHAIN_ICONS[String(t.chainId)]} label="" size="size-4" />
                    {CHAIN_NAMES[String(t.chainId)] ?? String(t.chainId)}
                    {on && <span aria-hidden="true">✓</span>}
                  </button>
                );
              })}
            </div>
            <button
              className="chip shrink-0 px-2 py-0.5 text-badge"
              aria-label={`${any ? 'None' : 'All'} of ${name}`}
              onClick={() => set(any ? value.filter((k) => !keys.includes(k)) : [...value, ...keys])}
            >
              {any ? 'None' : 'All'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Icon({ src, label, size }: { src: string | undefined; label: string; size: string }) {
  if (src) return <img src={src} alt="" className={`${size} shrink-0`} />;
  return (
    <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center rounded-full bg-line text-badge font-semibold`}>
      {label.slice(0, 1)}
    </span>
  );
}

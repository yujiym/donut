import type { ComponentChildren } from 'preact';
import { TOKEN_ICONS } from '../../lib/icons';

/** Four small scenes drawn from the real screens, a few words each: the pictures carry the explanation. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="grid gap-4 pt-8 pb-8">
      <h2 id="how-title" className="text-lg">How it works</h2>
      <ol className="m-0 grid list-none gap-x-3 gap-y-5 p-0 sm:grid-cols-2">
        <Item title="Sign a link" text="No account needed.">
          <div className="flex w-full items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-badge">
            <span className="text-muted">🔒</span>
            <span className="min-w-0 truncate">
              donut.0x7.sh/p#<span className="text-muted">eyJ2IjoxLCJh…</span>
            </span>
          </div>
          <span className="text-badge text-muted">✍️ signed by you</span>
        </Item>
        <Item title="Anyone tips" text="From any wallet.">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-badge font-semibold text-primary-fg">
            🍩 Buy me a donut!
          </span>
          <span className="flex gap-1 text-badge">
            <span className="rounded-full bg-primary px-2 py-0.5 text-primary-fg">1 🍩</span>
            <span className="rounded-full border border-line px-2 py-0.5">3 🍩</span>
            <span className="rounded-full border border-line px-2 py-0.5">5 🍩</span>
          </span>
        </Item>
        <Item title="You stay hidden" text="A fresh address every tip.">
          <div className="grid w-full gap-1 text-badge">
            <Row k="From" v="0x3f2…a19" />
            <Row k="To" v={<span className="rounded bg-bg px-1">🕶️ fresh address</span>} />
            <Row k="Amount" v="5 USDC" />
          </div>
        </Item>
        <Item title="Withdraw" text="We never hold funds.">
          <div className="flex w-full items-center gap-2">
            <img src={TOKEN_ICONS.USDC} alt="" className="size-6" />
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="text-badge text-muted">zUSDC</span>
              <span className="text-ui font-semibold">12.00</span>
            </span>
            <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-badge text-primary-fg">Withdraw</span>
          </div>
        </Item>
      </ol>
    </section>
  );
}

function Item({ title, text, children }: { title: string; text: string; children: ComponentChildren }) {
  return (
    <li className="grid min-w-0 content-start gap-2">
      <h3 className="text-ui font-semibold">
        {title} <span className="font-normal text-muted">— {text}</span>
      </h3>
      <div aria-hidden="true" className="grid h-24 min-w-0 grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-1.5 overflow-hidden rounded-card border border-line bg-card px-3">
        {children}
      </div>
    </li>
  );
}

function Row({ k, v }: { k: string; v: ComponentChildren }) {
  return (
    <span className="flex justify-between gap-2">
      <span className="text-muted">{k}</span>
      <span className="truncate">{v}</span>
    </span>
  );
}

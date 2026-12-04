import { SealCheck } from '../../components/SealCheck';
import type { ComponentChildren } from 'preact';
import { TOKEN_ICONS } from '../../lib/icons';

/** Four small scenes drawn from the real screens, a few words each: the pictures carry the explanation. */
export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="grid scroll-mt-28 gap-4 pt-8 pb-8">
      <h2 id="how-title" className="text-lg">How it works</h2>
      <ol className="m-0 grid list-none gap-x-3 gap-y-5 p-0 sm:grid-cols-2">
        <Item title="Sign a link" text="No account needed." frame>
          <BrowserBar>
            donut.0x7.sh/p#<span className="opacity-60">AQNrlmamqWcL…</span>
          </BrowserBar>
          {/* Your page, opened from the link: the header of /p. */}
          <div className="flex flex-1 flex-col gap-2 p-3">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-bg">
                <img src="/donut.svg" alt="" className="w-[62%]" />
              </span>
              <span className="grid min-w-0 leading-tight">
                <span className="truncate text-ui font-semibold">Your name</span>
                <span className="truncate text-[10px] text-muted">
                  <SealCheck className="text-good" /> Signed by you
                </span>
              </span>
            </div>
            {/* The tip form below the header, as placeholder lines. */}
            <span className="mt-1 h-1 w-[53%] rounded-full bg-line/40" />
            <span className="h-1 w-2/5 rounded-full bg-line/40" />
          </div>
        </Item>
        {/* A blog post with the button in its corner. */}
        <Item title="On your site" text="Anyone tips, from any wallet." frame>
          <BrowserBar>yourblog.com</BrowserBar>
          <div className="flex flex-1 flex-col gap-2 p-3">
            {/* The post's text, as placeholder lines. */}
            <span className="h-1.5 w-2/5 rounded-full bg-line/70" />
            <span className="h-1 w-[53%] rounded-full bg-line/40" />
            <span className="h-1 w-2/5 rounded-full bg-line/40" />
            <span className="mt-auto inline-flex self-end items-center gap-1 whitespace-nowrap rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-fg">
              🍩 Buy me a donut!
            </span>
          </div>
        </Item>
        <Item title="You stay hidden" text="A fresh address every tip.">
          <div className="grid w-full gap-1 text-badge">
            <Row k="From" v="0x3f2…a19" />
            <Row k="To" v={<span className="rounded bg-bg px-1">🕶️ fresh address</span>} />
            <Row k="Amount" v="4 USDC" />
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

/** A browser's tab bar across the top of a `frame` card, holding its address. */
function BrowserBar({ children }: { children: ComponentChildren }) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-3 py-1.5">
      <span className="flex gap-1">
        <span className="size-2 rounded-full bg-line" />
        <span className="size-2 rounded-full bg-line" />
        <span className="size-2 rounded-full bg-line" />
      </span>
      <span className="min-w-0 flex-1 truncate rounded-full bg-bg px-2 py-0.5 text-[10px] leading-tight text-muted">{children}</span>
    </div>
  );
}

/** `frame`: the card is a browser window: a BrowserBar on top, the page below, edge to edge instead of centred. */
function Item({ title, text, frame, children }: { title: string; text: string; frame?: boolean; children: ComponentChildren }) {
  return (
    <li className="grid min-w-0 content-start gap-2">
      <h3 className="text-ui font-semibold">
        {title} <span className="font-normal text-muted">— {text}</span>
      </h3>
      <div
        aria-hidden="true"
        className={`min-w-0 overflow-hidden rounded-card border border-line bg-card ${frame ? 'flex h-28 flex-col' : 'h-24 grid grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-1.5 px-3'}`}
      >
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

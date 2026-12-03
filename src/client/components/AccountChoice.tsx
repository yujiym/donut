export type AccountKind = 'browser' | 'passkey';

const OPTIONS: { kind: AccountKind; icon: string; title: string; text: () => string }[] = [
  { kind: 'browser', icon: '🦊', title: 'Browser wallet', text: () => 'MetaMask, Rabby… Your account goes wherever the wallet goes.' },
  { kind: 'passkey', icon: '🔑', title: 'Passkey', text: () => `No app needed. Opens only on ${location.hostname}, so back up its recovery phrase.` },
];

/** Which account receives the tips: an existing wallet (free to use anywhere) or a passkey wallet bound to this site. */
export function AccountChoice({ value, onChange }: { value: AccountKind; onChange: (k: AccountKind) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {OPTIONS.map((o) => {
        const on = value === o.kind;
        return (
          <button
            key={o.kind}
            aria-pressed={on}
            aria-label={o.title}
            onClick={() => onChange(o.kind)}
            className={`grid content-start gap-0.5 rounded-card border p-3 text-left ${
              on ? 'border-primary bg-primary text-primary-fg' : 'border-line bg-card text-fg'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <span aria-hidden="true">{o.icon}</span>
              {o.title}
            </span>
            <span className={`text-ui ${on ? 'opacity-75' : 'text-muted'}`}>{o.text()}</span>
          </button>
        );
      })}
    </div>
  );
}

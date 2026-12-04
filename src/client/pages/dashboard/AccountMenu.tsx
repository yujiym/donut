import { useEffect, useRef, useState } from 'preact/hooks';
import { type CreatorSession, accountId } from '../../lib/zerc20';

const ICON: Record<CreatorSession['kind'], string> = { browser: '🦊', passkey: '🔑', phrase: '🔑' };

/** The open account, top right: its address, and a menu with its zERC20 ID and a way out. */
export function AccountMenu({ session, onSignOut }: { session: CreatorSession; onSignOut: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const id = accountId(session.address);
  const close = () => setOpen(false);

  // A click anywhere else closes it, as a menu does.
  useEffect(() => {
    const away = (e: MouseEvent) => !menu.current?.contains(e.target as Node) && close();
    document.addEventListener('click', away);
    return () => document.removeEventListener('click', away);
  }, []);

  async function copy() {
    await navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const item = 'block w-full rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-left text-ui text-fg no-underline hover:bg-bg';
  return (
    <div ref={menu} className="relative ml-auto">
      <button
        aria-label={`Account ${session.address}`}
        aria-expanded={open}
        title={session.address}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded-full border-line bg-card py-1 pr-2.5 pl-2 text-badge text-fg"
      >
        <span aria-hidden="true">{ICON[session.kind]}</span>
        {session.address.slice(0, 6)}…{session.address.slice(-4)}
        <span aria-hidden="true" className="text-muted">▾</span>
      </button>
      {open && (
        <div className="absolute top-full right-0 z-20 mt-2 grid min-w-56 rounded-card border border-line bg-card p-1.5 shadow-lg">
          <span className="truncate border-b border-line px-2.5 pt-1 pb-2 text-badge text-muted" title={id}>zERC20 ID {id}</span>
          <button className={`${item} mt-1`} onClick={copy}>{copied ? 'Copied ✓' : 'Copy zERC20 ID'}</button>
          <a className={item} href="/">Make a button</a>
          <button className={item} onClick={() => { close(); onSignOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}

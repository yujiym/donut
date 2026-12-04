import type { ComponentChildren } from 'preact';

/** One numbered step of the maker. Only the open one shows its fields; the others fold to a one-line summary. */
export function Step(props: {
  n: number;
  title: string;
  icon?: ComponentChildren;
  summary: string;
  /** What the step is for, under its title while it is open. */
  hint?: string;
  open: boolean;
  done: boolean;
  onOpen: () => void;
  children: ComponentChildren;
}) {
  const { n, title, icon, summary, hint, open, done, onOpen, children } = props;
  return (
    <div className="-mx-4 grid gap-3 border-t border-line px-4 py-4 last:border-b sm:mx-0 sm:px-0">
      {/* On a phone the lines run edge to edge: the step reaches into main's padding and puts it back inside. */}
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-full text-ui font-semibold ${
            open || done ? 'bg-primary text-primary-fg' : 'border border-line text-muted'
          }`}
        >
          {done && !open ? '✓' : n}
        </span>
        <div className="grid min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-base">
            {icon}
            {title}
          </h2>
          {!open && summary && <p className="truncate text-ui text-muted">{summary}</p>}
          {open && hint && <p className="text-ui text-muted">{hint}</p>}
        </div>
        {!open && (
          <button className="chip px-2.5 py-1 text-badge" onClick={onOpen} aria-label={`Edit ${title}`}>
            Edit
          </button>
        )}
      </div>
      {open && <div className="grid gap-3 sm:pl-10">{children}</div>}
    </div>
  );
}

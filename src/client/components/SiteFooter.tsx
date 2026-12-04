/** The foot of the site's own pages; each leaves out the link to itself. */
export function SiteFooter({ here }: { here: 'home' | 'dashboard' }) {
  return (
    <footer className="mt-auto flex flex-wrap justify-center gap-x-4 gap-y-1 pt-8 pb-8 text-ui text-muted [&_a]:text-fg">
      {here !== 'home' && <a href="/#how-it-works">How it works</a>}
      {here !== 'dashboard' && <a href="/dashboard">Dashboard</a>}
      <a href="https://github.com/yujiym/donut" target="_blank" rel="noreferrer">GitHub</a>
      <span>
        Built on <a href="https://zerc20.io" target="_blank" rel="noreferrer">zERC20</a>
      </span>
    </footer>
  );
}

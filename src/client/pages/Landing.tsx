export function Landing() {
  return (
    <main>
      <h1>Private tips, one link away.</h1>
      <p>
        Share a link or drop a widget on your site. Supporters pay with the wallet they already have; zERC20 sends each tip
        to a fresh address that only you can spend, so nobody can add up what you receive.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <a className="btn primary" href="/dashboard">Create your tip page</a>
      </div>
    </main>
  );
}

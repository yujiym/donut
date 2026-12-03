export const api = {
  config: () =>
    fetch('/api/config').then(async (r) => {
      if (!r.ok) throw new Error(`config: ${r.status}`);
      return (await r.json()) as { networkUrl: string };
    }),
};

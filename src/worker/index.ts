import { Hono } from 'hono';
import { badgeSvg } from './badge';

/**
 * Stateless: no database, no logs. Profiles travel in links (`/p#<token>`), whose fragment never reaches this Worker,
 * and tip messages travel on chain. What is left here is the network setting and README badges.
 */
const app = new Hono<{ Bindings: Env }>();

app.get('/api/config', (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ networkUrl: c.env.ZERC20_NETWORK_URL });
});

/** `/badge.svg?text=@you&label=donut`: the text is whatever the link's owner wants it to say; it is not checked. */
app.get('/badge.svg', (c) => {
  const clean = (s: string | undefined, max: number) => (s ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, max);
  const label = clean(c.req.query('label'), 24) || 'donut';
  const text = clean(c.req.query('text'), 40) || 'privately';
  return c.body(badgeSvg(label, text), 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=86400',
  });
});

app.all('/api/*', (c) => c.json({ error: 'not-found' }, 404));

export default app;

import { describe, expect, it } from 'vitest';
import app from './index';

const env = { ZERC20_NETWORK_URL: 'https://testnet-v2.zerc20.io/network.json' } as Env;
const get = (path: string) => app.request(path, {}, env);

describe('worker routes', () => {
  it('/api/config gives the network URL and caches for 5 minutes', async () => {
    const res = await get('/api/config');
    expect(await res.json()).toEqual({ networkUrl: env.ZERC20_NETWORK_URL });
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
  });

  it('/badge.svg escapes markup and caches for a day', async () => {
    const res = await get(`/badge.svg?text=${encodeURIComponent('<script>"&')}&label=me`);
    const svg = await res.text();
    expect(res.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&#60;script&#62;&#34;&#38;');
    expect(svg).toContain('>me</text>');
  });

  it('/badge.svg strips control characters, cuts text at 40 and label at 24, and falls back when empty', async () => {
    const svg = await (await get(`/badge.svg?text=${'x'.repeat(50)}%01&label=${'y'.repeat(30)}`)).text();
    expect(svg).toContain(`>${'x'.repeat(40)}</text>`);
    expect(svg).toContain(`>${'y'.repeat(24)}</text>`);
    const empty = await (await get('/badge.svg?text=%01')).text();
    expect(empty).toContain('>donut</text>');
    expect(empty).toContain('>privately</text>');
  });

  it('every other /api route is a JSON 404: there is no profile API', async () => {
    const res = await get('/api/profiles/0xabc');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not-found' });
  });
});

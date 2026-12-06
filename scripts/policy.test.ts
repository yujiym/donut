// Repository rules that used to be prose in AGENTS.md and the skills, checked here instead.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_TOKEN_LENGTH } from '../src/shared/profile';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const tracked = execFileSync('git', ['ls-files'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

describe('repository policy', () => {
  it('the Worker stays stateless and non-custodial: no storage or secret bindings', () => {
    const kinds = [...read('cloudflare.config.ts').matchAll(/bindings\.(\w+)\(/g)].map((m) => m[1]);
    // A new kind (kv, d1, r2, durableObject, secret, ...) is a design change: it needs docs/design.md first.
    expect(new Set(kinds)).toEqual(new Set(['assets', 'text']));
  });

  it('code, docs, and tests are in English; CJK text appears only as UTF-8 test fixtures', () => {
    const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
    const fixtures = /(\.test\.ts|^scripts\/smoke-api\.ts)$/;
    const text = /\.(ts|tsx|js|json|md|qnt|yml|yaml|html|css)$|^verify\/donut-verify$/;
    const offenders = tracked.filter((f) => text.test(f) && !fixtures.test(f) && f !== 'pnpm-lock.yaml' && cjk.test(read(f)));
    expect(offenders).toEqual([]);
  });

  it('w.js accepts the same longest token as the app', () => {
    expect(read('public/w.js')).toContain(`t.length <= ${MAX_TOKEN_LENGTH} `);
  });

  it('each verify journey test title starts with its sub-feature ID, so `donut-verify run <j> -- --grep <id>` selects it', () => {
    const journeys = tracked.filter((f) => /^verify\/journeys\/.+\.e2e\.ts$/.test(f));
    expect(journeys.length).toBeGreaterThan(0);
    for (const f of journeys) {
      const prefix = f.replace(/^verify\/journeys\/|\.e2e\.ts$/g, '').split('-')[0];
      for (const [, title] of read(f).matchAll(/\btest(?:\.todo)?\(\s*['"`](.+?)['"`]/g)) {
        expect(title, f).toMatch(new RegExp(`^${prefix}(-[a-z]+)+: `));
      }
    }
  });
});

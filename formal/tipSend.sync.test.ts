// formal/tipSend.qnt models the tip send path. This test fails whenever that code changes, so the model is re-read
// against it instead of silently drifting.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** The modeled code: `TipPending`, `waitForTip`, and `sendTip` in zerc20.ts, all of TipForm.tsx, and the versions of
 * the two libraries whose behavior the model assumes (`depositTransactions` pays a fresh burn address every call;
 * `waitForTransactionReceipt` times out while the transaction can still be mined). */
function modeledCodeHash(): string {
  const zerc20 = read('src/client/lib/zerc20.ts');
  const start = zerc20.indexOf('export class TipPending');
  const end = zerc20.indexOf('\n// ----', start);
  if (start < 0 || end < 0) throw new Error('zerc20.ts: TipPending through sendTip not found; update modeledCodeHash');
  const deps = JSON.parse(read('package.json')).dependencies;
  return createHash('sha256')
    .update([zerc20.slice(start, end), read('src/client/components/TipForm.tsx'), deps.viem, deps['@zerc20/wallet-sdk']].join('\0'))
    .digest('hex')
    .slice(0, 16);
}

it('formal/tipSend.qnt was re-checked against the current tip send code', () => {
  const line = read('formal/tipSend.qnt').match(/^\/\/ model-sync: ([0-9a-f]{16})(.*)$/m);
  const recorded = line?.[1];
  const actual = modeledCodeHash();
  expect(
    recorded,
    `The tip send code changed. Re-read formal/tipSend.qnt against it: each action must still be one awaited call the code
makes, and a code change that the model no longer describes means changing the model, not the invariant. Never weaken
noDoublePay, lower MAX_WRAPS or --max-steps, or drop an action to make it pass. Then run \`pnpm verify:tip-send\`, and
set the line in formal/tipSend.qnt to: // model-sync: ${actual} <why the model still describes the code>`,
  ).toBe(actual);
});

it('the model-sync line says why the model still describes the code', () => {
  const why = read('formal/tipSend.qnt').match(/^\/\/ model-sync: [0-9a-f]{16} (.*)$/m)?.[1] ?? '';
  // A bare hash bump is what drifted in practice: say what changed and why no action or invariant had to.
  expect(why.trim().split(/\s+/).length, 'add a reason after the hash').toBeGreaterThanOrEqual(5);
});

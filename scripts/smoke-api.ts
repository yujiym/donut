// End-to-end check of the stateless server against a running dev server: node scripts/smoke-api.ts [origin]
// Also prints a signed test profile token (TOKEN=...) for browser tests.
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { type Profile, encodePayload, makeToken, profileMessage } from '../src/shared/profile.ts';
import { deriveMsgKey } from '../src/shared/seal.ts';

const origin = process.argv[2] ?? 'http://localhost:5173';
let failed = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`, ok ? '' : (extra ?? ''));
  if (!ok) failed++;
};

let r = await fetch(`${origin}/api/config`);
const cfg = await r.json();
check('config gives the zERC20 network', r.status === 200 && /network\.json$/.test(cfg.networkUrl), cfg);
r = await fetch(`${origin}/badge.svg?text=${encodeURIComponent('ゆうじ <script>')}`);
const svg = await r.text();
check('badge renders and escapes its text', r.status === 200 && (r.headers.get('content-type') ?? '').includes('svg') && svg.includes('ゆうじ') && !svg.includes('<script>'));
r = await fetch(`${origin}/api/profiles/anyone`);
check('no profile API (stateless)', r.status === 404);
r = await fetch(`${origin}/w.js`);
check('widget loader served', r.status === 200 && (await r.text()).includes('donut widget loader'));
for (const path of ['/p', '/embed', '/widget', '/dashboard']) {
  r = await fetch(`${origin}${path}`);
  check(`${path} serves the app`, r.status === 200 && (await r.text()).includes('id="root"'));
}

const acct = privateKeyToAccount(generatePrivateKey());
const profile: Profile = {
  address: acct.address, name: 'Smoke ゆうじ', bio: 'stateless test', avatarUrl: '',
  tokens: ['84532:zUSDC', '80002:zJPYC'], amounts: ['1', '5'], msgKey: deriveMsgKey(new Uint8Array(32).fill(1)).publicKey,
};
const payload = encodePayload(profile);
console.log(`TOKEN=${makeToken(payload, await acct.signMessage({ message: profileMessage(payload) }))}`);
process.exit(failed ? 1 : 0);

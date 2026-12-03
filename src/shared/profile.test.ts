import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';
import { type Profile, b64urlDecode, b64urlEncode, encodePayload, makeToken, profileMessage, readToken, validateProfile } from './profile';

const acct = privateKeyToAccount(generatePrivateKey());
const base: Profile = {
  address: acct.address,
  name: 'ゆうじ 🎨',
  bio: 'I draw things',
  avatarUrl: 'https://example.com/a.png',
  tokens: ['84532:zUSDC', '80002:zJPYC'],
  amounts: ['1', '3.5'],
  msgKey: 'a'.repeat(64),
};

async function tokenFor(p: Profile, signer = acct) {
  const payload = encodePayload(p);
  return makeToken(payload, await signer.signMessage({ message: profileMessage(payload) }));
}

describe('validateProfile', () => {
  it('accepts a good profile', () => expect(validateProfile(base)).toEqual([]));
  it('rejects bad amounts, tokens and urls', () => {
    expect(validateProfile({ ...base, amounts: ['0'] })).toHaveLength(1);
    expect(validateProfile({ ...base, amounts: ['1.1234567'] })).toHaveLength(1);
    expect(validateProfile({ ...base, tokens: ['base:usdc'] })).toHaveLength(1);
    expect(validateProfile({ ...base, tokens: ['1:zETH', '1:zETH'] })).toHaveLength(1);
    expect(validateProfile({ ...base, avatarUrl: 'javascript:alert(1)' })).toHaveLength(1);
  });
});

describe('profile tokens', () => {
  it('round-trips a signed profile', async () => {
    const t = await tokenFor(base);
    expect(t.length).toBeLessThan(700);
    const p = await readToken(t);
    expect(p).toEqual({ ...base, address: acct.address.toLowerCase() });
  });

  it('refuses a token signed by another account', async () => {
    const other = privateKeyToAccount(generatePrivateKey());
    await expect(readToken(await tokenFor(base, other))).rejects.toThrow(/not signed by the account it pays/);
  });

  it('refuses a token whose payload was changed after signing', async () => {
    const t = await tokenFor(base);
    const [payload, sig] = t.split('.') as [string, string];
    const json = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
    json.k = 'b'.repeat(64); // swap the message key for an attacker's
    const forged = `${b64urlEncode(new TextEncoder().encode(JSON.stringify(json)))}.${sig}`;
    await expect(readToken(forged)).rejects.toThrow(/not signed/);
  });

  it('refuses malformed and oversized tokens', async () => {
    await expect(readToken('not a token')).rejects.toThrow(/malformed/);
    await expect(readToken(`${'A'.repeat(3000)}.AA`)).rejects.toThrow(/malformed/);
  });
});

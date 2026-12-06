import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';
import { MAX_TOKEN_LENGTH, type Profile, b64urlDecode, b64urlEncode, encodePayload, makeToken, profileMessage, readToken, validateProfile } from './profile';

const acct = privateKeyToAccount(generatePrivateKey());
const base: Profile = {
  address: acct.address,
  name: 'ゆうじ 🎨',
  bio: 'I draw things',
  avatarUrl: 'https://example.com/a.png',
  tokens: ['84532:zUSDC', '80002:zJPYC'],
  msgKey: 'a'.repeat(64),
};

async function tokenFor(p: Profile, signer = acct) {
  const payload = encodePayload(p);
  return makeToken(payload, await signer.signMessage({ message: profileMessage(payload) }));
}

describe('validateProfile', () => {
  it('accepts a good profile', () => expect(validateProfile(base)).toEqual([]));
  it('rejects bad tokens and urls', () => {
    expect(validateProfile({ ...base, tokens: ['base:usdc'] })).toHaveLength(1);
    expect(validateProfile({ ...base, tokens: ['1:zETH', '1:zETH'] })).toHaveLength(1);
    expect(validateProfile({ ...base, avatarUrl: 'javascript:alert(1)' })).toHaveLength(1);
  });
});

describe('profile tokens', () => {
  it('round-trips a signed profile', async () => {
    const t = await tokenFor(base);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(t.length).toBeLessThan(250);
    const p = await readToken(t);
    expect(p).toEqual({ ...base, address: acct.address.toLowerCase() });
  });

  it('round-trips a bare profile, big chain ids and a symbol without a code', async () => {
    const bare: Profile = { address: acct.address, name: '', bio: '', avatarUrl: '', tokens: ['8453:zUSDC', '999999999999:zFOO'], msgKey: '' };
    const t = await tokenFor(bare);
    expect(await readToken(t)).toEqual({ ...bare, address: acct.address.toLowerCase() });
  });

  it('keeps the longest valid profile under the length limit', async () => {
    const longest: Profile = {
      ...base,
      name: '🍩'.repeat(30),
      bio: 'あ'.repeat(280),
      avatarUrl: `https://${'a'.repeat(292)}`,
      tokens: Array.from({ length: 12 }, (_, i) => `${999999999900 + i}:zTOKENSYMBOL${i}`),
    };
    const t = await tokenFor(longest);
    expect(t.length).toBeLessThanOrEqual(MAX_TOKEN_LENGTH);
    expect((await readToken(t)).bio).toBe(longest.bio);
  });

  it('refuses a token signed by another account', async () => {
    const other = privateKeyToAccount(generatePrivateKey());
    await expect(readToken(await tokenFor(base, other))).rejects.toThrow(/not signed by the account it pays/);
  });

  it('refuses a token whose payload was changed after signing', async () => {
    const signed = await tokenFor(base);
    const bytes = b64urlDecode(signed);
    const swapped = b64urlDecode(encodePayload({ ...base, msgKey: 'b'.repeat(64) })); // an attacker's message key
    const forged = new Uint8Array([...swapped, ...bytes.subarray(bytes.length - 64)]);
    await expect(readToken(b64urlEncode(forged))).rejects.toThrow(/not signed/);
  });

  it('refuses malformed and oversized tokens', async () => {
    await expect(readToken('not a token')).rejects.toThrow(/malformed/);
    await expect(readToken('A'.repeat(3000))).rejects.toThrow(/malformed/);
    await expect(readToken('AAAA')).rejects.toThrow(/malformed/);
    const t = b64urlDecode(await tokenFor(base));
    await expect(readToken(b64urlEncode(new Uint8Array([...t.subarray(0, -64), 0, ...t.subarray(-64)])))).rejects.toThrow(/malformed/);
  });

  it('says a link with an unknown symbol code is from a newer version', async () => {
    const payload = b64urlDecode(encodePayload({ ...base, tokens: ['8453:zUSDC'] }));
    // version, flags, address (20), count, chainId 8453 (2 bytes of LEB128), then the symbol code
    payload[25] = 200;
    const sig = await acct.signMessage({ message: profileMessage(b64urlEncode(payload)) });
    await expect(readToken(makeToken(b64urlEncode(payload), sig))).rejects.toThrow(/newer version/);
  });

  it('keeps symbol codes append-only: links already signed must read the same', () => {
    const codes = ['zUSDC', 'zJPYC', 'zETH', 'zBNB', 'zPOL'].map((sym) => b64urlDecode(encodePayload({ ...base, tokens: [`8453:${sym}`] }))[25]);
    expect(codes).toEqual([1, 2, 3, 4, 5]);
  });
});

import { describe, expect, it } from 'vitest';
import { BUCKETS, MAX_MESSAGE_BYTES, SEAL_OVERHEAD, deriveMsgKey, messageBytes, open, openTipMessage, pad, seal, sealTipMessage, unpad } from './seal';

const seed = new Uint8Array(32).fill(7);

it('derives a stable key from the seed', () => {
  expect(deriveMsgKey(seed).publicKey).toBe(deriveMsgKey(seed).publicKey);
  expect(deriveMsgKey(new Uint8Array(32)).publicKey).not.toBe(deriveMsgKey(seed).publicKey);
});

describe('padding', () => {
  it('pads to fixed buckets and back', () => {
    for (const n of [0, 1, 126, 127, 300, 510]) {
      const p = pad(new Uint8Array(n).fill(65));
      expect(BUCKETS).toContain(p.length);
      expect(unpad(p).length).toBe(n);
    }
  });
  it('refuses what fits no bucket', () => expect(() => pad(new Uint8Array(511))).toThrow(/too long/));
});

describe('sealed messages', () => {
  it('opens only with the creator key, and hides the length beyond its bucket', () => {
    const k = deriveMsgKey(seed);
    const a = sealTipMessage({ text: 'ありがとう 🎉', from: 'yu' }, k.publicKey);
    const b = sealTipMessage({ text: 'x'.repeat(90), from: '' }, k.publicKey);
    expect(a.length).toBe(SEAL_OVERHEAD + 128);
    expect(b.length).toBe(a.length);
    expect(openTipMessage(a, k.secret)).toEqual({ text: 'ありがとう 🎉', from: 'yu' });
    expect(() => open(a, deriveMsgKey(new Uint8Array(32)).secret)).toThrow();
  });
  it('fails on tampering', () => {
    const k = deriveMsgKey(seed);
    const s = seal('hi', k.publicKey);
    s[s.length - 1]! ^= 1;
    expect(() => open(s, k.secret)).toThrow();
  });
  it('fits long Japanese text into the largest bucket without splitting characters', () => {
    const k = deriveMsgKey(seed);
    const m = openTipMessage(sealTipMessage({ text: 'あ🎉'.repeat(200), from: '名前'.repeat(30) }, k.publicKey), k.secret);
    expect(messageBytes(m)).toBeLessThanOrEqual(MAX_MESSAGE_BYTES);
    expect(m.text.length).toBeGreaterThan(100);
    expect(m.text).not.toMatch(/\uFFFD/);
    expect([...m.from].length).toBe(40);
  });
  it('caps text and name', () => {
    const k = deriveMsgKey(seed);
    const m = openTipMessage(sealTipMessage({ text: 'y'.repeat(400), from: 'z'.repeat(60) }, k.publicKey), k.secret);
    expect(m.text.length).toBe(280);
    expect(m.from.length).toBe(40);
  });
});

it('rides after wrap(uint256,address) calldata and comes back off it', async () => {
  const { concatHex, bytesToHex, encodeFunctionData, hexToBytes, parseAbi } = await import('viem');
  const { WRAP_CALLDATA_BYTES } = await import('./seal');
  const k = deriveMsgKey(seed);
  const wrap = encodeFunctionData({
    abi: parseAbi(['function wrap(uint256 amount, address receiver) payable']),
    args: [1_000_000n, '0x000000000000000000000000000000000000dEaD'],
  });
  expect((wrap.length - 2) / 2).toBe(WRAP_CALLDATA_BYTES);
  const input = concatHex([wrap, bytesToHex(sealTipMessage({ text: 'gm', from: '' }, k.publicKey))]);
  const tail = hexToBytes(input).subarray(WRAP_CALLDATA_BYTES);
  expect(openTipMessage(tail, k.secret).text).toBe('gm');
});

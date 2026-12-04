import { describe, expect, it, vi } from 'vitest';
import { WalletSilent, isRequestPending, notEnoughText, withTimeout } from './walletHelp';

describe('withTimeout', () => {
  it('passes an answer through', async () => {
    await expect(withTimeout(Promise.resolve(1), 1000)).resolves.toBe(1);
  });

  it('gives up on a silent wallet', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => {}), 1000);
    vi.advanceTimersByTime(1000);
    await expect(p).rejects.toBeInstanceOf(WalletSilent);
    vi.useRealTimers();
  });
});

describe('isRequestPending', () => {
  it('knows EIP-1193 -32002 and its wordings', () => {
    expect(isRequestPending({ code: -32002 })).toBe(true);
    expect(isRequestPending(new Error('Request of type wallet_requestPermissions already pending'))).toBe(true);
    expect(isRequestPending(new Error('User rejected the request.'))).toBe(false);
  });
});

describe('notEnoughText', () => {
  const o = { held: '0', symbol: 'USDC', underlying: '0xD9D3a44745a5d04197024a20fD5BeD9b8B56C60D', chainName: 'Base Sepolia' };
  it('names the test token on a testnet', () => {
    expect(notEnoughText({ ...o, testnet: true })).toContain('0xD9D3a44745a5d04197024a20fD5BeD9b8B56C60D');
  });
  it('stays short on mainnet', () => {
    expect(notEnoughText({ ...o, testnet: false })).toBe('Your wallet holds 0 USDC: not enough for this tip.');
  });
});

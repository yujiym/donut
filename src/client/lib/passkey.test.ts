import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodePayload, makeToken, profileMessage, readToken } from '../../shared/profile';
import { mnemonicToAccount } from 'viem/accounts';
import { authenticatePasskey, createPasskey, PasskeyNotFound, passkeyAccount, passkeySeed, prfOutput, prfSalt, recoveryPhrase, seedFromPhrase } from './passkey';
import { CanisterClient, fetchPasskeySeed, storePasskeySeed } from '@zerc20/storage-sdk';

vi.mock('@zerc20/storage-sdk', () => ({
  CanisterClient: class {},
  fetchPasskeySeed: vi.fn(),
  storePasskeySeed: vi.fn(),
}));

const seed = () => crypto.getRandomValues(new Uint8Array(32));

// Only the extension output is read by this pure boundary parser.
const credential = (output?: ArrayBuffer) => ({
  getClientExtensionResults: () => ({ prf: { results: output ? { first: output } : undefined } }),
} as PublicKeyCredential);

describe('passkey seed', () => {
  it('keeps the versioned salt stable', () => {
    expect(new TextDecoder().decode(prfSalt())).toBe('donut/wallet/prf/v1');
  });

  it('requires a 32-byte PRF result', () => {
    const bytes = seed();
    expect(prfOutput(credential(bytes.buffer))).toEqual(bytes);
    expect(() => prfOutput(credential())).toThrow('supports PRF');
    expect(() => prfOutput(credential(new ArrayBuffer(31)))).toThrow('supports PRF');
  });

  it('uses the saved seed on another device, even when it differs from PRF', async () => {
    const prf = seed();
    const saved = seed();
    vi.mocked(fetchPasskeySeed).mockResolvedValue(saved);
    const client = new CanisterClient({} as never, '');
    expect(await passkeySeed(client, prf)).toEqual(saved);
    expect(storePasskeySeed).toHaveBeenLastCalledWith(client, prf, saved);
  });

  it('uses PRF deterministically for a new account and fails closed on lookup errors', async () => {
    const prf = seed();
    const client = new CanisterClient({} as never, '');
    vi.mocked(fetchPasskeySeed).mockResolvedValue(null);
    expect(await passkeySeed(client, prf)).toEqual(prf);
    expect(storePasskeySeed).toHaveBeenLastCalledWith(client, prf, prf);
    vi.mocked(fetchPasskeySeed).mockRejectedValue(new Error('offline'));
    await expect(passkeySeed(client, prf)).rejects.toThrow('offline');
  });

  it('signs a profile with the derived local account for the unchanged verifier', async () => {
    const bytes = seed();
    const account = passkeyAccount(bytes);
    expect(passkeyAccount(bytes).address).toEqual(account.address);
    const profile = { address: account.address, name: 'Creator', bio: '', avatarUrl: '', tokens: ['84532:zUSDC'], amounts: ['1'], msgKey: '' };
    const payload = encodePayload(profile);
    const token = makeToken(payload, await account.signMessage({ message: profileMessage(payload) }));
    expect(await readToken(token)).toEqual({ ...profile, address: account.address.toLowerCase() });
  });
});


describe('WebAuthn ceremonies', () => {
  afterEach(() => vi.unstubAllGlobals());

  class Credential {
    rawId = crypto.getRandomValues(new Uint8Array(24)).buffer;
    constructor(readonly output?: ArrayBuffer) {}
    getClientExtensionResults() { return { prf: { results: this.output ? { first: this.output } : undefined } }; }
  }

  function setup() {
    const get = vi.fn();
    const create = vi.fn();
    vi.stubGlobal('PublicKeyCredential', Credential);
    vi.stubGlobal('navigator', { credentials: { get, create } });
    vi.stubGlobal('location', { hostname: 'donut-test.0x7.sh' });
    return { get, create };
  }

  it('discovers existing passkeys with the current RP and fixed PRF salt', async () => {
    const { get } = setup();
    get.mockResolvedValue(new Credential(seed().buffer));
    await authenticatePasskey();
    const options = get.mock.calls[0]![0].publicKey;
    expect(options.rpId).toBe('donut-test.0x7.sh');
    expect(options.allowCredentials).toBeUndefined();
    expect(options.extensions.prf.eval.first).toEqual(prfSalt());
    expect(options.userVerification).toBe('required');
  });

  it('offers creation after cancellation without creating automatically', async () => {
    const { get, create } = setup();
    get.mockRejectedValue(new DOMException('cancelled', 'NotAllowedError'));
    await expect(authenticatePasskey()).rejects.toBeInstanceOf(PasskeyNotFound);
    expect(create).not.toHaveBeenCalled();
  });

  it('retries missing creation PRF exactly once, using the new credential', async () => {
    const { get, create } = setup();
    const made = new Credential();
    create.mockResolvedValue(made);
    get.mockResolvedValue(new Credential(seed().buffer));
    await createPasskey();
    expect(create.mock.calls[0]![0].publicKey.rp.id).toBe('donut-test.0x7.sh');
    expect(create.mock.calls[0]![0].publicKey.authenticatorSelection.residentKey).toBe('required');
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0]![0].publicKey.allowCredentials).toEqual([{ type: 'public-key', id: made.rawId }]);
  });

  it('rejects providers that return no PRF after the retry', async () => {
    const { get, create } = setup();
    create.mockResolvedValue(new Credential());
    get.mockResolvedValue(new Credential());
    await expect(createPasskey()).rejects.toThrow('supports PRF');
    expect(get).toHaveBeenCalledTimes(1);
  });
});

describe('recovery phrase', () => {
  it('is the seed as 24 words, and gives the seed back', () => {
    const s = seed();
    const phrase = recoveryPhrase(s);
    expect(phrase.split(' ')).toHaveLength(24);
    expect(seedFromPhrase(phrase)).toEqual(s);
  });

  it('opens the same public account in any wallet that imports it', () => {
    const s = seed();
    expect(mnemonicToAccount(recoveryPhrase(s)).address).toBe(passkeyAccount(s).address);
  });

  it('takes spacing and case loosely, but refuses wrong words', () => {
    const s = seed();
    const phrase = recoveryPhrase(s);
    expect(seedFromPhrase(`  ${phrase.toUpperCase().split(' ').join('   ')} \n`)).toEqual(s);
    expect(() => seedFromPhrase(phrase.split(' ').slice(0, 12).join(' '))).toThrow('24 words');
    // A fixed seed, so the changed word fails the checksum every run, not 255 runs in 256.
    const words = recoveryPhrase(new Uint8Array(32)).split(' ');
    words[0] = 'ability';
    expect(() => seedFromPhrase(words.join(' '))).toThrow('24 words');
  });
});

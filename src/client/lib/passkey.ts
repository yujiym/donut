import { CanisterClient, fetchPasskeySeed, storePasskeySeed } from '@zerc20/storage-sdk';
import { accountKey, type Network } from '@zerc20/wallet-sdk';
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { privateKeyToAccount } from 'viem/accounts';

// Changing this value changes the wallet. Keep it stable across releases.
export const PRF_SALT = 'donut/wallet/prf/v1';
export const prfSalt = () => new TextEncoder().encode(PRF_SALT);

export class PasskeyNotFound extends Error {
  constructor() {
    super('No passkey selected. Try again, or create one if you have none for this site.');
  }
}

export function prfOutput(credential: PublicKeyCredential): Uint8Array {
  const output = credential.getClientExtensionResults().prf?.results?.first;
  if (!output || output.byteLength !== 32) {
    throw new Error('This passkey cannot unlock donut. Choose a passkey provider that supports PRF.');
  }
  return output instanceof ArrayBuffer
    ? new Uint8Array(output)
    : new Uint8Array(output.buffer, output.byteOffset, output.byteLength);
}

export const passkeyAccount = (seed: Uint8Array) => privateKeyToAccount(accountKey(seed));

export async function passkeySeed(client: CanisterClient, prf: Uint8Array): Promise<Uint8Array> {
  // A new wallet uses the PRF itself, so concurrent first opens converge on one seed.
  // Always read storage first: a restored wallet can have a different seed.
  const seed = (await fetchPasskeySeed(client, prf)) ?? prf;
  if (seed.length !== 32) throw new Error('The saved passkey seed is invalid.');
  await storePasskeySeed(client, prf, seed);
  return seed;
}

export async function authenticatePasskey(credentialId?: ArrayBuffer): Promise<PublicKeyCredential> {
  if (!globalThis.PublicKeyCredential || !navigator.credentials) {
    throw new Error('Passkeys are unavailable in this browser. Use a browser with passkey and PRF support.');
  }
  let credential: Credential | null;
  try {
    credential = await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: location.hostname,
      userVerification: 'required',
      ...(credentialId ? { allowCredentials: [{ type: 'public-key' as const, id: credentialId }] } : {}),
      extensions: { prf: { eval: { first: prfSalt() } } },
    } });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotAllowedError') throw new PasskeyNotFound();
    throw e;
  }
  if (!(credential instanceof PublicKeyCredential)) throw new PasskeyNotFound();
  return credential;
}

export async function createPasskey(): Promise<PublicKeyCredential> {
  if (!globalThis.PublicKeyCredential || !navigator.credentials) {
    throw new Error('Passkeys are unavailable in this browser.');
  }
  const credential = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { id: location.hostname, name: 'donut' },
    user: { id: crypto.getRandomValues(new Uint8Array(32)), name: `donut ${new Date().toLocaleDateString()}`, displayName: 'donut creator' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    extensions: { prf: { eval: { first: prfSalt() } } },
  } });
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey creation was cancelled.');
  // Some providers evaluate PRF only during authentication, even when creation supports it.
  if (!credential.getClientExtensionResults().prf?.results?.first) {
    const authenticated = await authenticatePasskey(credential.rawId);
    prfOutput(authenticated);
    return authenticated;
  }
  prfOutput(credential);
  return credential;
}

export async function unlockPasskey(network: Promise<Network>, create = false) {
  // Start WebAuthn before waiting for network access, in the initiating click.
  const credential = await (create ? createPasskey() : authenticatePasskey());
  const prf = prfOutput(credential);
  const { storage } = await network;
  const client = await CanisterClient.connect(storage.host, storage.canisterId);
  const seed = await passkeySeed(client, prf);
  const account = passkeyAccount(seed);
  return { seed, account, credentialId: credential.rawId };
}

// The recovery phrase: the seed as 24 BIP-39 words, the convention of the zERC20 SDK (`accountKey` derives the public
// account from these words), so a wallet given the phrase opens the same public account, and the phrase reopens the
// whole zERC20 account here even without the passkey or this site.
export const recoveryPhrase = (seed: Uint8Array) => entropyToMnemonic(seed, wordlist);

export function seedFromPhrase(phrase: string): Uint8Array {
  const words = phrase.trim().toLowerCase().split(/\s+/).join(' ');
  if (words.split(' ').length !== 24 || !validateMnemonic(words, wordlist)) {
    throw new Error('Enter the 24 words of your recovery phrase, in order.');
  }
  return mnemonicToEntropy(words, wordlist);
}

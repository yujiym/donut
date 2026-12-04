import { idbDel, idbGet, idbSet } from './idb';

/**
 * The dashboard's open account, kept until Sign out so a reload does not ask the wallet again.
 *
 * The seed is sealed with an AES-GCM key that WebCrypto made non-extractable: IndexedDB holds the key as an object
 * this browser can use but no script can read, so a copy of the profile's data does not give the seed away. This
 * browser itself, or a script running on this site, can still open the account: Sign out forgets it.
 */
export interface Remembered {
  kind: 'browser' | 'passkey' | 'phrase';
  address: string;
  seed: Uint8Array;
  /** The passkey that asks again before a spend. */
  credentialId?: ArrayBuffer;
}

const RECORD = 'dashboard:session';
const KEY = 'dashboard:session-key';

interface Sealed extends Omit<Remembered, 'seed'> {
  iv: Uint8Array;
  sealed: ArrayBuffer;
}

async function sealingKey(): Promise<CryptoKey> {
  const saved = await idbGet<CryptoKey>(KEY);
  if (saved) return saved;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await idbSet(KEY, key);
  return key;
}

export async function remember(r: Remembered): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealingKey(), r.seed as BufferSource);
  const { seed: _, ...rest } = r;
  await idbSet(RECORD, { ...rest, iv, sealed } satisfies Sealed);
}

/** The remembered account, or `null`: none, or one this browser can no longer open (its key is gone). */
export async function recall(): Promise<Remembered | null> {
  try {
    const [rec, key] = await Promise.all([idbGet<Sealed>(RECORD), idbGet<CryptoKey>(KEY)]);
    if (!rec || !key) return null;
    const seed = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv as BufferSource }, key, rec.sealed));
    const { iv: _, sealed: __, ...rest } = rec;
    return { ...rest, seed };
  } catch {
    return null;
  }
}

export async function forget(): Promise<void> {
  await Promise.all([idbDel(RECORD), idbDel(KEY)]);
}

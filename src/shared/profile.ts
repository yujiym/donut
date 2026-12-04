/**
 * A creator's profile, carried in the link itself instead of a database: `/p#<token>`.
 *
 * token = base64url(payload ‖ 64-byte compact signature (EIP-2098))
 *
 * payload, packed as bytes so a link stays short:
 *   version (1) · flags (1: name, bio, avatar, message key) · address (20)
 *   · token count (1) · per token: chainId (LEB128) + symbol code (1; 0 = the symbol spelled out, length-prefixed)
 *   · message key (32, if flagged) · name, bio, avatar URL without `https://` (each LEB128 length + UTF-8, if flagged)
 *
 * The creator's wallet signs `profileMessage(base64url(payload))`, so the page can check that the address paid is the
 * one that made the link (and that nobody swapped the message key on the way). The fragment never reaches the server,
 * so it does not learn whose page is opened either.
 */
import {
  type Address,
  type Hex,
  bytesToHex,
  compactSignatureToSignature,
  hexToBytes,
  isAddress,
  parseSignature,
  recoverMessageAddress,
  serializeCompactSignature,
  serializeSignature,
  signatureToCompactSignature,
} from 'viem';

export interface Profile {
  /** The creator's EOA, which is their zERC20 account. */
  address: Address;
  name: string;
  bio: string;
  avatarUrl: string;
  /** Tokens taken, as `chainId:symbol` (e.g. `84532:zUSDC`). The first is the default. */
  tokens: string[];
  /** x25519 public key (hex, no 0x) tip messages are sealed to. Empty: no messages. */
  msgKey: string;
}

const VERSION = 1;
/** Symbol codes: append only, a code once given keeps its meaning. */
const SYMBOLS = ['', 'zUSDC', 'zJPYC', 'zETH', 'zBNB', 'zPOL'];
const NAME = 1, BIO = 2, AVATAR = 4, KEY = 8;
const SIG_BYTES = 64;

const HEX32 = /^[0-9a-f]{64}$/;
const TOKEN_RE = /^\d{1,12}:[A-Za-z0-9]{1,16}$/;
/** What a token may hold: base64url. */
export const TOKEN_CHARS = /^[A-Za-z0-9_-]+$/;
/** Above the longest valid profile (60-character name, 280-character bio, 300-character avatar URL, 12 tokens). */
export const MAX_TOKEN_LENGTH = 2200;
/** Shorter than any token (its signature alone is 86 characters): a fragment this short is a section's anchor. */
export const MIN_TOKEN_LENGTH = 86;

/** The problems with `p`, empty when it is fine. */
export function validateProfile(p: Profile): string[] {
  const errors: string[] = [];
  if (!isAddress(p.address)) errors.push('address: not an address');
  if (p.name.length > 60) errors.push('name: at most 60 characters');
  if (p.bio.length > 280) errors.push('bio: at most 280 characters');
  if (p.avatarUrl && !/^https:\/\/[^\s"'<>]{1,300}$/.test(p.avatarUrl)) errors.push('avatarUrl: an https URL');
  if (p.tokens.length < 1 || p.tokens.length > 12 || !p.tokens.every((t) => TOKEN_RE.test(t)))
    errors.push('tokens: 1-12 of chainId:symbol');
  if (new Set(p.tokens).size !== p.tokens.length) errors.push('tokens: no duplicates');
  if (p.msgKey && !HEX32.test(p.msgKey)) errors.push('msgKey: 32 bytes hex');
  return errors;
}

/** The text the creator's wallet signs for a profile. */
export const profileMessage = (payloadB64: string) => `donut: my page\n${payloadB64}`;

/** The payload of `p`, as base64url: what the creator signs (`profileMessage`), then hands to `makeToken`. */
export function encodePayload(p: Profile): string {
  const out: number[] = [VERSION, 0, ...hexToBytes(p.address)];
  const text = (s: string) => {
    const b = new TextEncoder().encode(s);
    varint(out, b.length);
    out.push(...b);
  };
  out.push(p.tokens.length);
  for (const t of p.tokens) {
    const [chain, symbol] = t.split(':') as [string, string];
    varint(out, Number(chain));
    const code = SYMBOLS.indexOf(symbol);
    out.push(code > 0 ? code : 0);
    if (code <= 0) text(symbol);
  }
  let flags = 0;
  if (p.msgKey) { flags |= KEY; out.push(...hexToBytes(`0x${p.msgKey}`)); }
  if (p.name) { flags |= NAME; text(p.name); }
  if (p.bio) { flags |= BIO; text(p.bio); }
  if (p.avatarUrl) { flags |= AVATAR; text(p.avatarUrl.replace(/^https:\/\//, '')); }
  out[1] = flags;
  return b64urlEncode(Uint8Array.from(out));
}

/** A profile token from a payload (`encodePayload`) and its signature by the profile's address. */
export function makeToken(payloadB64: string, signature: Hex): string {
  const compact = hexToBytes(serializeCompactSignature(signatureToCompactSignature(parseSignature(signature))));
  const payload = b64urlDecode(payloadB64);
  const bytes = new Uint8Array(payload.length + SIG_BYTES);
  bytes.set(payload);
  bytes.set(compact, payload.length);
  return b64urlEncode(bytes);
}

export class ProfileError extends Error {}

/** Reads and checks a token: well formed, valid, and signed by the address it pays. */
export async function readToken(token: string): Promise<Profile> {
  if (token.length > MAX_TOKEN_LENGTH || !TOKEN_CHARS.test(token)) throw new ProfileError('This link is malformed.');
  let bytes: Uint8Array;
  try {
    bytes = b64urlDecode(token);
  } catch {
    throw new ProfileError('This link is malformed.');
  }
  if (bytes.length <= SIG_BYTES) throw new ProfileError('This link is malformed.');
  const payload = bytes.subarray(0, bytes.length - SIG_BYTES);
  const sig = bytes.subarray(bytes.length - SIG_BYTES);
  if (payload[0]! > VERSION) throw new ProfileError('This link is from a newer version.');
  let profile: Profile;
  try {
    profile = decodePayload(payload);
  } catch (e) {
    throw e instanceof ProfileError ? e : new ProfileError('This link is malformed.');
  }
  const errors = validateProfile(profile);
  if (errors.length) throw new ProfileError(`This link is invalid (${errors[0]}).`);
  const signer = await recoverMessageAddress({
    message: profileMessage(b64urlEncode(payload)),
    signature: serializeSignature(compactSignatureToSignature({ r: bytesToHex(sig.subarray(0, 32)), yParityAndS: bytesToHex(sig.subarray(32)) })),
  }).catch(() => null);
  if (!signer || signer.toLowerCase() !== profile.address.toLowerCase())
    throw new ProfileError('This link was not signed by the account it pays. Do not use it.');
  return profile;
}

function decodePayload(b: Uint8Array): Profile {
  let i = 0;
  const need = (n: number) => {
    if (i + n > b.length) throw new Error('short');
    const s = b.subarray(i, i + n);
    i += n;
    return s;
  };
  const byte = () => need(1)[0]!;
  const uint = () => {
    let n = 0;
    for (let mul = 1; ; mul *= 128) {
      const x = byte();
      n += (x & 127) * mul;
      if (x < 128) return n;
      if (mul > 2 ** 42) throw new Error('varint');
    }
  };
  const text = () => new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(need(uint()));
  if (byte() !== VERSION) throw new Error('version');
  const flags = byte();
  const address = bytesToHex(need(20)) as Address;
  const tokens: string[] = [];
  for (let n = byte(); n > 0; n--) {
    const chain = uint();
    const code = byte();
    const symbol = code === 0 ? text() : SYMBOLS[code];
    if (!symbol) throw new ProfileError('This link is from a newer version.');
    tokens.push(`${chain}:${symbol}`);
  }
  const msgKey = flags & KEY ? bytesToHex(need(32)).slice(2) : '';
  const name = flags & NAME ? text() : '';
  const bio = flags & BIO ? text() : '';
  const avatarUrl = flags & AVATAR ? `https://${text()}` : '';
  if (i !== b.length || flags & ~(NAME | BIO | AVATAR | KEY)) throw new Error('trailing');
  return { address, name, bio, avatarUrl, tokens, msgKey };
}

/** Unsigned LEB128, by arithmetic: chain ids can pass 2^31. */
function varint(out: number[], n: number) {
  while (n >= 128) {
    out.push((n % 128) | 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
}

export function b64urlEncode(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

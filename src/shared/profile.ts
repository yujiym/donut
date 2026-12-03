/**
 * A creator's profile, carried in the link itself instead of a database: `/p#<token>`.
 *
 * token = base64url(JSON payload) "." base64url(65-byte signature)
 *
 * The creator's wallet signs `profileMessage(payloadB64)`, so the page can check that the address paid is the one that
 * made the link (and that nobody swapped the message key or presets on the way). The fragment never reaches the server,
 * so it does not learn whose page is opened either.
 */
import { type Address, type Hex, bytesToHex, hexToBytes, isAddress, recoverMessageAddress } from 'viem';

export interface Profile {
  /** The creator's EOA, which is their zERC20 account. */
  address: Address;
  name: string;
  bio: string;
  avatarUrl: string;
  /** Tokens taken, as `chainId:symbol` (e.g. `84532:zUSDC`). The first is the default. */
  tokens: string[];
  /** Preset amounts in the token's units. */
  amounts: string[];
  /** x25519 public key (hex, no 0x) tip messages are sealed to. Empty: no messages. */
  msgKey: string;
}

interface Payload {
  v: 1;
  a: string;
  n?: string;
  b?: string;
  i?: string;
  t: string[];
  m: string[];
  k?: string;
}

const HEX32 = /^[0-9a-f]{64}$/;
const AMOUNT_RE = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,6})?$/;
const TOKEN_RE = /^\d{1,12}:[A-Za-z0-9]{1,16}$/;
/** What a token may hold: base64url and the dot between its halves. */
export const TOKEN_CHARS = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export const MAX_TOKEN_LENGTH = 2000;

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
  if (p.amounts.length < 1 || p.amounts.length > 6 || !p.amounts.every((a) => AMOUNT_RE.test(a) && Number(a) > 0))
    errors.push('amounts: 1-6 positive amounts, up to 6 decimals');
  if (p.msgKey && !HEX32.test(p.msgKey)) errors.push('msgKey: 32 bytes hex');
  return errors;
}

/** The text the creator's wallet signs for a profile. */
export const profileMessage = (payloadB64: string) => `donut: my page\n${payloadB64}`;

export function encodePayload(p: Profile): string {
  const payload: Payload = { v: 1, a: p.address.toLowerCase(), t: p.tokens, m: p.amounts };
  if (p.name) payload.n = p.name;
  if (p.bio) payload.b = p.bio;
  if (p.avatarUrl) payload.i = p.avatarUrl;
  if (p.msgKey) payload.k = p.msgKey;
  return b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
}

/** A profile token from a payload (`encodePayload`) and its signature by the profile's address. */
export const makeToken = (payloadB64: string, signature: Hex) => `${payloadB64}.${b64urlEncode(hexToBytes(signature))}`;

export class ProfileError extends Error {}

/** Reads and checks a token: well formed, valid, and signed by the address it pays. */
export async function readToken(token: string): Promise<Profile> {
  if (token.length > MAX_TOKEN_LENGTH || !TOKEN_CHARS.test(token)) throw new ProfileError('This link is malformed.');
  const [payloadB64, sigB64] = token.split('.') as [string, string];
  let payload: Payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadB64)));
  } catch {
    throw new ProfileError('This link is malformed.');
  }
  if (payload?.v !== 1) throw new ProfileError('This link is from a newer version.');
  const profile: Profile = {
    address: String(payload.a) as Address,
    name: String(payload.n ?? ''),
    bio: String(payload.b ?? ''),
    avatarUrl: String(payload.i ?? ''),
    tokens: Array.isArray(payload.t) ? payload.t.map(String) : [],
    amounts: Array.isArray(payload.m) ? payload.m.map(String) : [],
    msgKey: String(payload.k ?? ''),
  };
  const errors = validateProfile(profile);
  if (errors.length) throw new ProfileError(`This link is invalid (${errors[0]}).`);
  const signer = await recoverMessageAddress({
    message: profileMessage(payloadB64),
    signature: bytesToHex(b64urlDecode(sigB64)),
  }).catch(() => null);
  if (!signer || signer.toLowerCase() !== profile.address.toLowerCase())
    throw new ProfileError('This link was not signed by the account it pays. Do not use it.');
  return profile;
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

/**
 * Tip messages, sealed to the creator and carried on chain at the end of the tipper's wrap transaction's calldata.
 *
 * Sealed box: x25519 ephemeral key, HKDF-SHA256, XChaCha20-Poly1305. The output is ephemeral public key ‖ nonce ‖
 * ciphertext, which looks random and names no one. The plaintext is padded to a fixed bucket, so the length tells
 * only the bucket.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';

/** The message key this app derives from the creator's zERC20 seed. The seed itself never leaves the device. */
export function deriveMsgKey(seed: Uint8Array) {
  const secret = hkdf(sha256, seed, undefined, utf8ToBytes('donut/msg-x25519/v1'), 32);
  return { secret, publicKey: bytesToHex(x25519.getPublicKey(secret)) };
}

const INFO = utf8ToBytes('donut/seal/v1');
/** Plaintext sizes a message is padded to (2 bytes of length included). */
export const BUCKETS = [128, 256, 512] as const; // keep MAX_MESSAGE_BYTES in step with the last
/** What sealing adds: ephemeral key, nonce, tag. */
export const SEAL_OVERHEAD = 32 + 24 + 16;

const sealKey = (shared: Uint8Array, ephPub: Uint8Array, recipient: Uint8Array) =>
  hkdf(sha256, shared, concatBytes(ephPub, recipient), INFO, 32);

export function pad(plain: Uint8Array): Uint8Array {
  const size = BUCKETS.find((b) => plain.length + 2 <= b);
  if (!size) throw new Error(`message too long: ${plain.length} bytes, at most ${BUCKETS.at(-1)! - 2}`);
  const out = new Uint8Array(size);
  out[0] = plain.length >> 8;
  out[1] = plain.length & 0xff;
  out.set(plain, 2);
  return out;
}

export function unpad(padded: Uint8Array): Uint8Array {
  const len = ((padded[0] ?? 0) << 8) | (padded[1] ?? 0);
  if (len > padded.length - 2) throw new Error('bad padding');
  return padded.subarray(2, 2 + len);
}

/** Seals `plaintext` to x25519 public key `recipientHex`. */
export function seal(plaintext: string, recipientHex: string): Uint8Array {
  const recipient = hexToBytes(recipientHex);
  const eph = randomBytes(32);
  const ephPub = x25519.getPublicKey(eph);
  const key = sealKey(x25519.getSharedSecret(eph, recipient), ephPub, recipient);
  const nonce = randomBytes(24);
  const ct = xchacha20poly1305(key, nonce).encrypt(pad(utf8ToBytes(plaintext)));
  return concatBytes(ephPub, nonce, ct);
}

/** Opens what `seal` sealed to the public key of `secret`. Throws if it was not sealed to it or was changed. */
export function open(sealed: Uint8Array, secret: Uint8Array): string {
  if (sealed.length < SEAL_OVERHEAD + BUCKETS[0]) throw new Error('sealed message too short');
  const ephPub = sealed.subarray(0, 32);
  const nonce = sealed.subarray(32, 56);
  const recipient = x25519.getPublicKey(secret);
  const key = sealKey(x25519.getSharedSecret(secret, ephPub), ephPub, recipient);
  return new TextDecoder().decode(unpad(xchacha20poly1305(key, nonce).decrypt(sealed.subarray(56))));
}

/** What a tip message says. The amount is not in it: the creator reads that from the deposit itself. */
export interface TipMessage {
  text: string;
  from: string;
}

export const MAX_TEXT = 280;
export const MAX_FROM = 40;
/** The most a message's JSON may take: the largest bucket less its 2 length bytes. */
export const MAX_MESSAGE_BYTES = 512 - 2; // BUCKETS.at(-1) less the 2 length bytes

const encodeMessage = (m: TipMessage) => JSON.stringify({ t: m.text, f: m.from });
/** UTF-8 bytes `m` takes sealed (before padding): Japanese takes 3 per character, so 280 characters may not fit. */
export const messageBytes = (m: TipMessage) => utf8ToBytes(encodeMessage(m)).length;

/** `m` cut to its limits, by characters and then by bytes, never splitting a character. */
export function fitMessage(m: TipMessage): TipMessage {
  const from = [...m.from].slice(0, MAX_FROM).join('');
  const chars = [...m.text].slice(0, MAX_TEXT);
  while (chars.length && messageBytes({ text: chars.join(''), from }) > MAX_MESSAGE_BYTES) chars.pop();
  return { text: chars.join(''), from };
}

export function sealTipMessage(m: TipMessage, recipientHex: string): Uint8Array {
  return seal(encodeMessage(fitMessage(m)), recipientHex);
}

export function openTipMessage(sealed: Uint8Array, secret: Uint8Array): TipMessage {
  const o = JSON.parse(open(sealed, secret));
  return { text: String(o.t ?? ''), from: String(o.f ?? '') };
}

/** The bytes after a wrap(uint256,address) call's arguments: where a tip message rides. */
export const WRAP_CALLDATA_BYTES = 4 + 32 + 32;

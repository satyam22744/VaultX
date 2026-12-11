import { argon2id } from 'hash-wasm';

export const KDF_PARAMETERS = {
  memorySize: 65_536, // KiB (64 MiB)
  iterations: 3,
  parallelism: 1,
  hashLength: 32,
} as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type WrappedKey = { iv: string; ciphertext: string };
export type EncryptedPayload = { iv: string; ciphertext: string; keyVersion?: number };

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const output = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) output[i] = binary.charCodeAt(i);
  return output;
}

export function randomBase64(byteLength = 16): string {
  return toBase64(crypto.getRandomValues(new Uint8Array(byteLength)));
}

async function deriveKeyEncryptionKey(masterPassword: string, salt: Uint8Array): Promise<CryptoKey> {
  const result = await argon2id({
    password: masterPassword,
    salt,
    parallelism: KDF_PARAMETERS.parallelism,
    iterations: KDF_PARAMETERS.iterations,
    memorySize: KDF_PARAMETERS.memorySize,
    hashLength: KDF_PARAMETERS.hashLength,
    outputType: 'binary',
  });
  const raw = result instanceof Uint8Array ? result : new Uint8Array(result as ArrayBuffer);
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function encryptBytesWithKey(bytes: Uint8Array, key: CryptoKey): Promise<WrappedKey> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(encrypted)) };
}

async function decryptBytesWithKey(payload: WrappedKey, key: CryptoKey): Promise<Uint8Array> {
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(payload.iv) },
    key,
    fromBase64(payload.ciphertext),
  );
  return new Uint8Array(decrypted);
}

export async function createVault(masterPassword: string) {
  if (masterPassword.length < 12) throw new Error('Master password must contain at least 12 characters.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kek = await deriveKeyEncryptionKey(masterPassword, salt);
  const generatedVaultKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const rawVaultKey = new Uint8Array(await crypto.subtle.exportKey('raw', generatedVaultKey));
  const vaultKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  const wrappedVaultKey = await encryptBytesWithKey(rawVaultKey, kek);

  // Recovery secret is high-entropy random material generated on this device.
  // It is never uploaded in plaintext; the server stores only this wrapped copy.
  const recoveryBytes = crypto.getRandomValues(new Uint8Array(32));
  const recoveryKey = await crypto.subtle.importKey('raw', recoveryBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  const recoveryWrappedVaultKey = await encryptBytesWithKey(rawVaultKey, recoveryKey);

  return {
    vaultKey,
    recoverySecret: toBase64(recoveryBytes),
    setupPayload: {
      kdfAlgorithm: 'argon2id' as const,
      kdfSalt: toBase64(salt),
      kdfParameters: KDF_PARAMETERS,
      wrappedVaultKey,
      recoveryWrappedVaultKey,
    },
  };
}

export async function unlockVault(masterPassword: string, config: {
  kdfSalt: string;
  kdfParameters: typeof KDF_PARAMETERS;
  wrappedVaultKey: WrappedKey;
}): Promise<CryptoKey> {
  const kek = await deriveKeyEncryptionKey(masterPassword, fromBase64(config.kdfSalt));
  const rawVaultKey = await decryptBytesWithKey(config.wrappedVaultKey, kek);
  if (rawVaultKey.length !== 32) throw new Error('Invalid vault key envelope.');
  return crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function recoverVault(recoverySecret: string, config: { recoveryWrappedVaultKey: WrappedKey }) {
  const bytes = fromBase64(recoverySecret.replace(/[\s-]+/g, ''));
  if (bytes.length !== 32) throw new Error('Recovery key is not valid.');
  const recoveryKey = await crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const rawVaultKey = await decryptBytesWithKey(config.recoveryWrappedVaultKey, recoveryKey);
  if (rawVaultKey.length !== 32) throw new Error('Recovery key is not valid.');
  return crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function rewrapVaultWithMaster(oldMasterPassword: string, newMasterPassword: string, config: {
  kdfSalt: string;
  wrappedVaultKey: WrappedKey;
}) {
  if (newMasterPassword.length < 12) throw new Error('New master password must contain at least 12 characters.');
  const oldKek = await deriveKeyEncryptionKey(oldMasterPassword, fromBase64(config.kdfSalt));
  const rawVaultKey = await decryptBytesWithKey(config.wrappedVaultKey, oldKek);
  const newSalt = crypto.getRandomValues(new Uint8Array(16));
  const newKek = await deriveKeyEncryptionKey(newMasterPassword, newSalt);
  const wrappedVaultKey = await encryptBytesWithKey(rawVaultKey, newKek);
  const vaultKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  return {
    vaultKey,
    envelope: { kdfSalt: toBase64(newSalt), kdfParameters: KDF_PARAMETERS, wrappedVaultKey },
  };
}

export async function recoverAndRewrapVault(recoverySecret: string, newMasterPassword: string, config: {
  recoveryWrappedVaultKey: WrappedKey;
}) {
  if (newMasterPassword.length < 12) throw new Error('New master password must contain at least 12 characters.');
  const bytes = fromBase64(recoverySecret.replace(/[\s-]+/g, ''));
  if (bytes.length !== 32) throw new Error('Recovery key is not valid.');
  const recoveryKey = await crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const rawVaultKey = await decryptBytesWithKey(config.recoveryWrappedVaultKey, recoveryKey);
  if (rawVaultKey.length !== 32) throw new Error('Recovery key is not valid.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kek = await deriveKeyEncryptionKey(newMasterPassword, salt);
  const wrappedVaultKey = await encryptBytesWithKey(rawVaultKey, kek);
  const vaultKey = await crypto.subtle.importKey('raw', rawVaultKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  return {
    vaultKey,
    envelope: { kdfSalt: toBase64(salt), kdfParameters: KDF_PARAMETERS, wrappedVaultKey },
  };
}

export async function encryptJson(value: unknown, key: CryptoKey): Promise<EncryptedPayload> {
  const payload = await encryptBytesWithKey(encoder.encode(JSON.stringify(value)), key);
  return { ...payload, keyVersion: 1 };
}

export async function decryptJson<T>(payload: EncryptedPayload, key: CryptoKey): Promise<T> {
  const bytes = await decryptBytesWithKey(payload, key);
  return JSON.parse(decoder.decode(bytes)) as T;
}

export async function encryptFile(file: File, key: CryptoKey) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const encrypted = await encryptBytesWithKey(bytes, key);
  return {
    encryptedBytes: fromBase64(encrypted.ciphertext),
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
    metadata: await encryptJson({ name: file.name, type: file.type || 'application/octet-stream', size: file.size }, key),
  };
}

export async function decryptFile(encryptedBytes: ArrayBuffer, iv: string, key: CryptoKey, metadata: EncryptedPayload) {
  const payload: WrappedKey = { iv, ciphertext: toBase64(new Uint8Array(encryptedBytes)) };
  const bytes = await decryptBytesWithKey(payload, key);
  const details = await decryptJson<{ name: string; type: string; size: number }>(metadata, key);
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return { blob: new Blob([arrayBuffer], { type: details.type }), name: details.name };
}

export function formatRecoverySecret(secret: string) {
  return secret.match(/.{1,4}/g)?.join('-') ?? secret;
}

export function estimatePasswordStrength(password: string) {
  let score = 0;
  if (password.length >= 12) score++;
  if (password.length >= 16) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return { score, label: ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'][score] };
}

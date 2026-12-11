import { beforeAll, describe, expect, it } from 'vitest';
import { createVault, decryptJson, encryptJson, recoverAndRewrapVault, rewrapVaultWithMaster, unlockVault } from './vaultCrypto';

const masterPassword = 'Correct Horse Battery Staple 2026!';
let created: Awaited<ReturnType<typeof createVault>>;

describe('VaultX client encryption', () => {
  beforeAll(async () => { created = await createVault(masterPassword); }, 120_000);

  it('encrypts and decrypts a vault item using the vault key', async () => {
    const item = { title: 'Example', password: 'Never store plaintext' };
    const encrypted = await encryptJson(item, created.vaultKey);
    expect(encrypted.ciphertext).not.toContain(item.password);
    await expect(decryptJson(encrypted, created.vaultKey)).resolves.toEqual(item);
  });

  it('wraps the vault key so the master password can unlock it', async () => {
    const config = {
      kdfSalt: created.setupPayload.kdfSalt,
      kdfParameters: created.setupPayload.kdfParameters,
      wrappedVaultKey: created.setupPayload.wrappedVaultKey,
    };
    const unlocked = await unlockVault(masterPassword, config);
    const encrypted = await encryptJson({ ok: true }, created.vaultKey);
    await expect(decryptJson(encrypted, unlocked)).resolves.toEqual({ ok: true });
  });

  it('allows a master password change by re-wrapping the same vault key', async () => {
    const config = { kdfSalt: created.setupPayload.kdfSalt, wrappedVaultKey: created.setupPayload.wrappedVaultKey };
    const changed = await rewrapVaultWithMaster(masterPassword, 'New Strong Master Password 2026!', config);
    const unlocked = await unlockVault('New Strong Master Password 2026!', { ...changed.envelope, kdfParameters: created.setupPayload.kdfParameters });
    const encrypted = await encryptJson({ retained: 'data' }, created.vaultKey);
    await expect(decryptJson(encrypted, unlocked)).resolves.toEqual({ retained: 'data' });
  });

  it('recovers and re-wraps the vault with the recovery key', async () => {
    const recovered = await recoverAndRewrapVault(created.recoverySecret, 'Recovered Master Password 2026!', {
      recoveryWrappedVaultKey: created.setupPayload.recoveryWrappedVaultKey,
    });
    const encrypted = await encryptJson({ recovery: 'works' }, created.vaultKey);
    await expect(decryptJson(encrypted, recovered.vaultKey)).resolves.toEqual({ recovery: 'works' });
    const unlocked = await unlockVault('Recovered Master Password 2026!', {
      kdfSalt: recovered.envelope.kdfSalt,
      kdfParameters: created.setupPayload.kdfParameters,
      wrappedVaultKey: recovered.envelope.wrappedVaultKey,
    });
    await expect(decryptJson(encrypted, unlocked)).resolves.toEqual({ recovery: 'works' });
  });

  it('rejects a wrong master password and modified ciphertext', async () => {
    const config = {
      kdfSalt: created.setupPayload.kdfSalt,
      kdfParameters: created.setupPayload.kdfParameters,
      wrappedVaultKey: created.setupPayload.wrappedVaultKey,
    };
    await expect(unlockVault('Wrong Master Password 123!', config)).rejects.toThrow();
    const encrypted = await encryptJson({ private: 'value' }, created.vaultKey);
    const tampered = { ...encrypted, ciphertext: `${encrypted.ciphertext.slice(0, -4)}AAAA` };
    await expect(decryptJson(tampered, created.vaultKey)).rejects.toThrow();
  });
});

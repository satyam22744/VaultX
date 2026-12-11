# VaultX security model and threat notes

## Protected by design

- A database read of vault item records should reveal ciphertext rather than the plaintext item payload.
- The Express API does not accept a master password or plaintext DEK.
- Vault item and document endpoints are scoped to the authenticated user.
- Admin endpoints require an authenticated account with the `admin` role and intentionally expose operational metadata only.
- Account passwords are hashed with Argon2id on the server.
- Browser vault encryption uses AES-256-GCM with a fresh random 12-byte nonce for every encryption call.
- Account sessions use HTTP-only cookies and Mongo-backed session storage.
- TOTP secrets are encrypted at rest with a separate server environment key.

## Not solved by this prototype

- Malicious JavaScript delivered by a compromised deployment pipeline or hosting administrator could access plaintext before encryption.
- Compromise of an unlocked user device, browser extensions, keyloggers, malware, or malicious browser add-ons can expose data.
- Account metadata (email, IP, user-agent, login times, ciphertext sizes and storage usage) is not zero-knowledge.
- The app does not yet include email verification, alert email delivery, a payment processor, passkeys, backup export, external key transparency, independent audit or penetration-test report.
- The implementation has not been formally cryptographically reviewed.

## Production-hardening checklist

- Independent review of cryptographic protocol and key lifecycle.
- Threat model and abuse-case review.
- Strict Content Security Policy and Trusted Types where supported.
- Restrict/monitor deployment credentials and require multi-person release approval.
- Reproducible builds and signed release artifacts.
- Use a dedicated private object store for encrypted documents.
- Configure secure HTTPS, HSTS, cookie policies and origin validation.
- Configure secrets management and key rotation.
- Dependency scanning, SAST, DAST and penetration testing.
- Backups and restore drills for the encrypted key envelopes and ciphertext.
- Privacy policy that explains metadata collection and retention.
- Rate limits and abuse monitoring tuned for production traffic.

## Recovery model

The server does not have a recovery backdoor. Users can recover the vault only by providing the recovery key generated on their device. If both master password and recovery key are lost, the server cannot decrypt the vault. This is an intentional consequence of the privacy model.

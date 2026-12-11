# VaultX — Secure Personal Information Manager

VaultX is a full-stack React + TypeScript + Tailwind + Node.js + Express + MongoDB starter application for managing passwords, encrypted notes and encrypted documents. It is designed around a client-side, zero-knowledge-style vault: the browser encrypts private vault content before sending it to the backend, and the backend stores ciphertext and account metadata.

> **Security status:** This is a development/college-project starter, not a production-certified password manager. Do not upload real passwords, financial records or confidential personal documents until the application has been independently security reviewed, penetration tested and deployed with hardened infrastructure.

## Features implemented

### Public site and account access
- Modern responsive landing page and feature/security sections.
- Account registration and login.
- Account passwords hashed on the server using Argon2id.
- Server-managed, HTTP-only session cookies stored in MongoDB.
- Login rate limiting and session revocation records.
- Optional TOTP MFA setup and login verification.
- Separate account password and vault master password.

### Client-side encrypted vault
- Browser-side Argon2id key derivation using `hash-wasm`.
- Random 256-bit vault data-encryption key (DEK).
- AES-256-GCM encryption for private item payloads and files.
- Master-password key-encryption key (KEK) wraps the DEK.
- Separate high-entropy recovery key wraps a second copy of the DEK.
- Master password changes re-wrap the DEK without decrypting every vault item.
- Recovery key flow re-wraps the DEK under a new master password.
- The vault key is kept in memory only; reloading the page locks the vault.
- Password strength checks and password generation run locally in the browser.

### User workspace
- Dashboard and local password-hygiene estimate.
- Password vault with add, edit, delete, local search, reveal and copy.
- Secure notes with add, edit, delete and local search.
- Encrypted document upload/download/delete using MongoDB GridFS.
- Security center and authenticator-based MFA.
- Login activity and active-device/session management.
- Settings and master-password re-wrapping.

### Admin console
- Operational dashboard.
- User management and account suspension/reactivation.
- Subscription plan assignment (administrative metadata only; payment gateway is not connected).
- Security event monitoring.
- Administrator audit log.
- Encrypted storage analytics.
- No admin API is provided to fetch or decrypt passwords, notes, or document contents.

## Architecture overview

```text
Browser (React)
  ├─ Account sign-in ──────────────── HTTPS/session cookie ───────┐
  ├─ Master password ── Argon2id ──> KEK                            │
  ├─ Random vault key (DEK)                                          │
  ├─ AES-256-GCM encrypt/decrypt private items and files            │
  └─ Plaintext only while vault is unlocked                         │
                                                                     ▼
Node.js + Express API
  ├─ Argon2id account-password verification
  ├─ HTTP-only Mongo-backed sessions
  ├─ Role-based admin endpoints
  ├─ Stores wrapped DEK and encrypted item payloads
  ├─ Stores encrypted document bytes in MongoDB GridFS
  └─ Security events + administrator audit metadata
                                                                     │
                                                                     ▼
MongoDB
  ├─ users (account metadata + password hash)
  ├─ vaults (KDF salt + wrapped key envelopes)
  ├─ vaultitems (ciphertext + nonce + item kind)
  ├─ vaultFiles.files / vaultFiles.chunks (encrypted file bytes)
  ├─ sessions / LoginSession records
  ├─ securityevents
  └─ adminauditlogs / subscriptions
```

The server does not receive the master password or plaintext vault DEK. User-visible vault item payloads (including titles and notes) are encrypted. Some operational metadata remains visible to the service, including user ID, email, item kind, ciphertext sizes, upload/access times, IP address and user-agent details. The application should disclose this in its privacy policy.

## Prerequisites

- Node.js 20 or later (Node.js 22 recommended).
- npm 10 or later.
- MongoDB 7 or a compatible MongoDB service.
- A modern browser with Web Crypto API support.

## 1. Install dependencies

From the project root:

```bash
npm install
```

The repository uses npm workspaces for `client` and `server`.

## 2. Configure the backend

Copy the example environment file:

```bash
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

Edit `server/.env`:

```env
NODE_ENV=development
PORT=4000
MONGO_URI=mongodb://127.0.0.1:27017/vaultx
SESSION_SECRET=replace-with-a-long-random-secret-at-least-32-characters
FRONTEND_URL=http://localhost:5173
MFA_ENCRYPTION_KEY=64-character-hex-key
BOOTSTRAP_ADMIN_EMAIL=admin@vaultx.local
BOOTSTRAP_ADMIN_PASSWORD=ChangeThisAdminPassword123!
MAX_FILE_BYTES=15728640
```

Generate a session secret and MFA encryption key instead of reusing the example values.

PowerShell examples:

```powershell
# A random session secret
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# A 32-byte MFA-at-rest encryption key (64 hexadecimal characters)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`MFA_ENCRYPTION_KEY` is required to enable TOTP MFA. Keep it out of source control and back it up securely. If it is lost, existing encrypted TOTP secrets cannot be decrypted by the backend.

The bootstrap administrator is created only when the configured email does not already exist. Change the bootstrap password before using a shared environment. Never commit `.env`.

## 3. Start MongoDB

Start your local MongoDB service, or use a private managed MongoDB instance. Confirm the URI in `MONGO_URI` is reachable by the backend.

## 4. Run VaultX

From the root folder:

```bash
npm run dev
```

- Frontend: <http://localhost:5173>
- Backend health check: <http://localhost:4000/api/health>

The Vite development server proxies `/api` requests to port 4000.

## 5. First run

1. Open the frontend.
2. Register a normal user account with a strong account password.
3. Create a separate vault master password (at least 12 characters).
4. Download and securely store the recovery key shown once.
5. Add a test password or note.
6. Inspect the `vaultitems` collection in MongoDB. You should see an item kind, nonce and ciphertext, not the plaintext content.
7. Upload a small dummy PDF or image. GridFS should contain encrypted bytes and encrypted metadata.
8. To access the admin console, sign in using the bootstrap admin credentials from `.env`.

Use dummy test data only.

## Demo admin login

The bootstrap account is created from:

- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`

The credentials are not hard-coded in the frontend. The admin account can manage accounts and platform metadata but cannot access user plaintext vault content through the API.

## Commands

```bash
npm run dev       # frontend + backend
npm run build     # TypeScript checks and frontend/backend builds
npm test          # client crypto tests + server authorization tests
```

You can also run workspaces separately:

```bash
npm run dev:client
npm run dev:server
npm --workspace client run build
npm --workspace server run build
```

## Project structure

```text
VaultX/
├── client/
│   └── src/
│       ├── components/       # User/admin layout and reusable UI
│       ├── contexts/         # In-memory authentication and vault key state
│       ├── crypto/           # Argon2id, AES-GCM, key wrapping, file encryption
│       ├── pages/            # Public, user and admin pages
│       └── services/         # API client
├── server/
│   └── src/
│       ├── config/           # Environment and MongoDB connection
│       ├── middleware/       # Session authentication, role and CSRF-origin checks
│       ├── models/           # Mongoose schemas
│       ├── routes/           # Auth, vault, items, files, security, admin APIs
│       ├── services/         # Security events, MFA secret encryption, sessions
│       └── index.ts
├── docs/
│   ├── architecture.md
│   └── security-model.md
└── README.md
```

## Important design notes and limitations

1. **Zero-knowledge is a design objective, not a certification.** The application server stores ciphertext and does not have the key needed to decrypt it through the normal API. This does not mean the whole hosting environment is incapable of attacking the browser.
2. **A malicious website deployment could serve modified JavaScript.** If an operator can change the client code delivered to a user, that code could attempt to read plaintext before encryption. Production deployment requires protected build/release pipelines, independent review, strong CSP, signed/reproducible releases where practical and external security assessment.
3. **Metadata remains visible.** Email, account status, storage size, timestamps, login IP/user-agent and ciphertext sizes may be visible to administrators or infrastructure operators.
4. **Account recovery is intentionally constrained.** The recovery key is generated on the user's device. VaultX cannot reset the vault master password without either the current master password or recovery key.
5. **MFA secrets are server-side account-authentication secrets.** They are encrypted at rest with `MFA_ENCRYPTION_KEY`. They are not vault content and are not covered by the zero-knowledge vault key.
6. **File storage uses MongoDB GridFS for a simple local prototype.** A production service should consider private object storage, upload scanning for operational safety, quotas, backup/restore tests and lifecycle policies. Scanning must be designed so that the scanner does not require plaintext access to user-encrypted files.
7. **Subscriptions are demo metadata.** No payment gateway, invoice service or real billing workflow is connected.
8. **Email delivery is not configured.** Registration does not currently perform email verification or deliver security alert emails.
9. **No production guarantee is implied.** Perform independent cryptographic review, penetration testing, dependency scanning, threat modeling and privacy/legal review before real-world use.

## Troubleshooting

- **MongoDB connection error:** confirm the MongoDB service is running and `MONGO_URI` is correct.
- **MFA setup error:** check that `MFA_ENCRYPTION_KEY` is exactly 64 hexadecimal characters and restart the backend.
- **Browser crypto unavailable:** use `localhost` or HTTPS. Web Crypto APIs require a secure context.
- **Session not retained:** use the same host consistently (`localhost`, not a mix of `localhost` and `127.0.0.1`) and ensure the browser accepts cookies.
- **Port already in use:** change `PORT` in `server/.env` or the Vite port in `client/vite.config.ts`.
- **File too large:** adjust `MAX_FILE_BYTES` in `server/.env` and keep the UI limit aligned.

## References

- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
- RFC 9106 — Argon2: https://www.rfc-editor.org/rfc/rfc9106.html
- MDN Web Crypto API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API

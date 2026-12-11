import argon2 from 'argon2';
import app from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { User } from './models/User.js';

async function bootstrapAdmin() {
  if (!env.bootstrapAdminEmail || !env.bootstrapAdminPassword) return;
  const email = env.bootstrapAdminEmail.toLowerCase();
  const exists = await User.findOne({ email });
  if (exists) return;
  const authPasswordHash = await argon2.hash(env.bootstrapAdminPassword, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  await User.create({ fullName: 'VaultX Administrator', email, authPasswordHash, role: 'admin', plan: 'premium' });
  console.log(`Bootstrap administrator created: ${email}`);
}

await connectDatabase();
await bootstrapAdmin();
app.listen(env.port, () => console.log(`VaultX API listening on http://localhost:${env.port}`));

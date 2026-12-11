import argon2 from 'argon2';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

let bootstrapPromise: Promise<void> | null = null;

/** Ensure the configured bootstrap administrator exists (once per process). */
export async function ensureBootstrapAdmin(): Promise<void> {
  if (!env.bootstrapAdminEmail || !env.bootstrapAdminPassword) return;
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      const email = env.bootstrapAdminEmail.toLowerCase();
      const exists = await User.exists({ email });
      if (exists) return;
      const authPasswordHash = await argon2.hash(env.bootstrapAdminPassword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });
      await User.create({
        fullName: 'VaultX Administrator',
        email,
        authPasswordHash,
        role: 'admin',
        plan: 'premium',
      });
      console.log(`Bootstrap administrator created: ${email}`);
    })().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
}

import app from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { ensureBootstrapAdmin } from './services/bootstrap.js';

await connectDatabase();
await ensureBootstrapAdmin();
app.listen(env.port, () => console.log(`VaultX API listening on http://localhost:${env.port}`));

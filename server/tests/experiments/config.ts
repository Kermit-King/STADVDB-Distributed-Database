import dotenv from 'dotenv';
import { resolve } from 'node:path';

// npm --prefix server runs Vitest with server as cwd, while this repository's
// private configuration is at its root. Existing shell variables take precedence.
dotenv.config({ path: resolve(import.meta.dirname, '../../../.env'), quiet: true });

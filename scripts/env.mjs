// Loads .env if present (no dependency). Real environment variables win.
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]] && m[2] !== '') process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

import { execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';

// Full dump (tables and data) with pg_dump. Contains client records: keep the file private.
for (const envFile of ['.env', 'backend/.env']) {
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
}

const source = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!source) {
  console.error('❌ Set DIRECT_URL (or DATABASE_URL) in .env before running a backup.');
  process.exit(1);
}

// Prisma adds its own query options (schema, pgbouncer), which PostgreSQL tools reject.
const url = new URL(source);
url.search = '';
// Handed over in the environment so the password never shows up in the process list.
const password = decodeURIComponent(url.password);
url.password = '';

const backupDir = path.resolve('backups');
fs.mkdirSync(backupDir, { recursive: true });
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupFile = path.join(backupDir, `db-backup-${timestamp}.sql`);

try {
  execFileSync('pg_dump', ['--clean', '--if-exists', '--no-owner', `--file=${backupFile}`, url.toString()], {
    stdio: 'inherit',
    env: { ...process.env, PGPASSWORD: password },
  });
  console.log(`✅ Backup complete: ${backupFile}`);
} catch (error) {
  fs.rmSync(backupFile, { force: true });
  console.error(
    error.code === 'ENOENT'
      ? '❌ pg_dump was not found. Install the PostgreSQL client tools (same major version as the server or newer).'
      : `❌ Backup failed: ${error.message}`,
  );
  process.exit(1);
}

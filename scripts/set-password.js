import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_FILE = path.join(__dirname, '..', 'data', 'auth.json');

const password = process.argv[2];
if (!password || password.length < 6) {
  console.error('Usage: node scripts/set-password.js <new-password-min-6-chars>');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const plainSha256 = crypto.createHash('sha256').update(password, 'utf8').digest('hex');
const saltedSha256 = crypto.createHash('sha256').update(`${salt}:${plainSha256}`, 'utf8').digest('hex');

fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
fs.writeFileSync(
  AUTH_FILE,
  JSON.stringify(
    {
      algorithm: 'sha256',
      salt,
      saltedSha256,
      updatedAt: new Date().toISOString()
    },
    null,
    2
  ),
  'utf8'
);

console.log('Dashboard SHA-256 password hash updated in data/auth.json');

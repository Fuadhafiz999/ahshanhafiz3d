import crypto from 'crypto';

const password = process.argv[2];

if (!password) {
  console.error('Usage: npm run hash-password "your-password"');
  process.exit(1);
}

const hash = crypto.createHash('sha256').update(password, 'utf8').digest('hex');

console.log(`\nSHA-256: ${hash}\n`);
console.log('Use it as DASHBOARD_PASSWORD_SHA256:');
console.log('  • on Vercel: Project → Settings → Environment Variables');
console.log('  • locally:   add it to .env, then restart the dev server\n');

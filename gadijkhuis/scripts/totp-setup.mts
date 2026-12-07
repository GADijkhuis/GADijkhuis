// Sets up the authenticator-app login for the presenter.
//   npm run totp:setup                  print a QR code + secret (nothing is saved)
//   npm run totp:setup -- --write       also save PRESENTER_TOTP_SECRET to .env.local (gitignored)
//   npm run totp:setup -- --force       replace an existing secret (your old authenticator entry stops working)
//   npm run totp:setup -- --code        print the current code for the secret in .env.local (testing / lost phone)
// Then add the same PRESENTER_TOTP_SECRET to Vercel (Settings > Environment Variables) and redeploy.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import QRCode from 'qrcode';
import { generateSecret, otpauthUri, totp } from '../src/server/totp.ts';

const ENV_FILE = '.env.local';
const args = new Set(process.argv.slice(2));

try {
  process.loadEnvFile(ENV_FILE);
} catch {
  // no .env.local yet
}
const existing = process.env['PRESENTER_TOTP_SECRET'];

if (args.has('--code')) {
  if (!existing) {
    console.error(`No PRESENTER_TOTP_SECRET in ${ENV_FILE}. Run: npm run totp:setup -- --write`);
    process.exit(1);
  }
  console.log(totp(existing));
  process.exit(0);
}

if (existing && !args.has('--force')) {
  console.error(`${ENV_FILE} already has a PRESENTER_TOTP_SECRET. Replacing it would lock out your current authenticator entry.`);
  console.error('Run with --force to replace it, or --code to print the current code.');
  process.exit(1);
}

const secret = generateSecret();
const uri = otpauthUri(secret, 'presenter', 'GADijkhuis presentations');

console.log('\nScan this QR code with your authenticator app (Google Authenticator, 1Password, Aegis, ...):\n');
console.log(await QRCode.toString(uri, { type: 'terminal', small: true }));
console.log(`Or enter this key manually (time-based, 6 digits):\n\n  ${secret}\n`);

if (args.has('--write')) {
  const current = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : '';
  const kept = current
    .split(/\r?\n/)
    .filter((line) => !/^\s*PRESENTER_TOTP_SECRET\s*=/.test(line))
    .join('\n')
    .replace(/\n*$/, '\n');
  const base = kept === '\n' ? '' : kept;
  writeFileSync(ENV_FILE, `${base}PRESENTER_TOTP_SECRET=${secret}\n`);
  console.log(`Saved to ${ENV_FILE} (gitignored).`);
} else {
  console.log(`Add this line to ${ENV_FILE} (or re-run with --write):\n\n  PRESENTER_TOTP_SECRET=${secret}\n`);
}
console.log('Also add PRESENTER_TOTP_SECRET to Vercel (Settings > Environment Variables) and redeploy.');
console.log('Clear this terminal afterwards: the QR code and key are the login to your presentations.\n');

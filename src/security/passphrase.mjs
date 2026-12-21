// AMC-Logs logo is integrated here: passphrase policy stays on the device, with no network check.

export const MIN_PASSPHRASE_LENGTH = 12;

const COMMON = [
  'password',
  'passphrase',
  '123456',
  '123456789',
  'qwerty',
  'letmein',
  'welcome',
  'admin',
  'astlogs',
  'ast-logs',
  'amblogs',
  'amb-logs',
  'amclogs',
  'amc-logs',
];

export function passphraseStrength(passphrase) {
  const value = String(passphrase ?? '');
  let score = 0;
  if (value.length >= 12) score += 1;
  if (value.length >= 16) score += 1;
  if (value.length >= 20) score += 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(value),
  ).length;
  if (classes >= 2) score += 1;
  if (classes >= 4) score += 1;
  if (/(.)\1{2,}/.test(value) || /(?:0123|1234|abcd|qwer)/i.test(value)) score -= 1;
  const lower = value.toLowerCase();
  if (COMMON.some((word) => lower.includes(word))) score -= 1;
  score = Math.max(0, Math.min(4, score));
  return { score, label: ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'][score] };
}

export function assertPassphrase(passphrase, businessName) {
  if (typeof passphrase !== 'string' || passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters`);
  }
  const business = String(businessName ?? '').trim();
  if (business && passphrase.trim().toLowerCase() === business.toLowerCase()) {
    throw new Error('passphrase must not match the business name');
  }
}

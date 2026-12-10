const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);

function normalizeUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = await derive(password, salt, 64);
  return salt + ':' + hash.toString('hex');
}

async function matchesPassword(password, stored) {
  const candidate = await hashPassword(password, stored?.split(':')[0] || '00000000000000000000000000000000');
  return Boolean(stored) && timingSafeEqual(Buffer.from(candidate), Buffer.from(stored));
}

module.exports = { normalizeUrl, hashPassword, matchesPassword };

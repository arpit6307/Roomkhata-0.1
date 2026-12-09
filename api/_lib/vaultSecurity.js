import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function base64UrlDecode(str) {
  const normalized = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function randomToken(bytes = 32) {
  return base64UrlEncode(crypto.randomBytes(bytes));
}

// -----------------------------------------------------------------------------
// RFC 4648 Base32 & RFC 6238 TOTP (Google Authenticator / Authy compatible)
// -----------------------------------------------------------------------------
export function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(base32) {
  const clean = String(base32 || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function createTotpSecret(accountLabel = 'Founder', issuer = 'RoomKhata Vault') {
  const raw = crypto.randomBytes(20);
  const secret = encodeBase32(raw);
  const otpauthUri =
    `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(accountLabel)}` +
    `?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
  return { secret, otpauthUri };
}

export function generateTotpCode(secretBase32, timestampMs = Date.now(), stepSec = 30) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSec);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
}

export function verifyTotpToken(secretBase32, token, windowSteps = 1, timestampMs = Date.now()) {
  const clean = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean) || !secretBase32) return false;
  const tokenBuf = Buffer.from(clean);
  for (let w = -windowSteps; w <= windowSteps; w += 1) {
    const expected = generateTotpCode(secretBase32, timestampMs + w * 30 * 1000);
    const expBuf = Buffer.from(expected);
    if (expBuf.length === tokenBuf.length && crypto.timingSafeEqual(expBuf, tokenBuf)) {
      return true;
    }
  }
  return false;
}

// -----------------------------------------------------------------------------
// Salted scrypt Vault PIN Hashing
// -----------------------------------------------------------------------------
export function hashVaultPin(pin) {
  const cleanPin = String(pin || '').trim();
  if (cleanPin.length < 4 || cleanPin.length > 32) {
    throw new Error('Vault PIN must be between 4 and 32 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(cleanPin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyVaultPin(pin, storedHash) {
  if (!pin || !storedHash || !storedHash.includes(':')) return false;
  const [salt, hexHash] = String(storedHash).split(':');
  if (!salt || !hexHash) return false;
  const candidate = crypto.scryptSync(String(pin).trim(), salt, 32);
  const target = Buffer.from(hexHash, 'hex');
  if (candidate.length !== target.length) return false;
  return crypto.timingSafeEqual(candidate, target);
}

// -----------------------------------------------------------------------------
// Short-Lived Elevated Vault Token (HMAC-SHA256)
// -----------------------------------------------------------------------------
export function signElevatedToken(payload, secret, ttlMs = 15 * 60 * 1000) {
  const data = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + ttlMs,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const body = base64UrlEncode(JSON.stringify(data));
  const sig = base64UrlEncode(crypto.createHmac('sha256', secret).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyElevatedToken(token, secret, nowMs = Date.now()) {
  if (!token || !secret || !String(token).includes('.')) return null;
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const expectedSig = base64UrlEncode(crypto.createHmac('sha256', secret).update(body).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(body).toString('utf8'));
    if (!parsed?.exp || nowMs > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// FIDO2 / WebAuthn Hardware Passkey Cryptographic Verification (SPKI P-256 / RS256)
// -----------------------------------------------------------------------------
export function verifyWebAuthnAssertion({
  expectedChallenge,
  allowedOrigins = [],
  storedPublicKeyBase64,
  storedAlgorithm = -7,
  clientDataJSONB64Url,
  authenticatorDataB64Url,
  signatureB64Url,
}) {
  if (!expectedChallenge || !storedPublicKeyBase64) {
    return { ok: false, reason: 'Missing challenge or enrolled public key.' };
  }

  let clientData;
  try {
    clientData = JSON.parse(base64UrlDecode(clientDataJSONB64Url).toString('utf8'));
  } catch {
    return { ok: false, reason: 'Malformed WebAuthn clientDataJSON.' };
  }

  if (clientData.type !== 'webauthn.get') {
    return { ok: false, reason: 'Invalid WebAuthn ceremony type.' };
  }
  if (clientData.challenge !== expectedChallenge) {
    return { ok: false, reason: 'Challenge mismatch or replay attempt.' };
  }
  if (allowedOrigins.length > 0 && !allowedOrigins.includes(clientData.origin)) {
    return { ok: false, reason: `Untrusted origin: ${clientData.origin}` };
  }

  const authDataBuf = base64UrlDecode(authenticatorDataB64Url);
  if (authDataBuf.length < 37) {
    return { ok: false, reason: 'Truncated authenticatorData.' };
  }

  // Verify User Present (UP) flag bit 0 is set
  const flags = authDataBuf[32];
  if ((flags & 0x01) === 0) {
    return { ok: false, reason: 'Physical user presence check failed.' };
  }

  // Verify rpIdHash matches origin hostname
  try {
    const hostname = new URL(clientData.origin).hostname;
    const expectedRpHash = crypto.createHash('sha256').update(hostname).digest();
    const actualRpHash = authDataBuf.subarray(0, 32);
    if (!crypto.timingSafeEqual(expectedRpHash, actualRpHash)) {
      return { ok: false, reason: 'RP ID hash mismatch.' };
    }
  } catch {
    return { ok: false, reason: 'Invalid origin URL in clientData.' };
  }

  const clientDataHash = crypto.createHash('sha256').update(base64UrlDecode(clientDataJSONB64Url)).digest();
  const signedBytes = Buffer.concat([authDataBuf, clientDataHash]);
  const signatureBuf = base64UrlDecode(signatureB64Url);
  const publicKeyDer = base64UrlDecode(storedPublicKeyBase64);

  const keyType = storedAlgorithm === -257 ? 'rsa' : 'ec';
  try {
    const keyObj = crypto.createPublicKey({ key: publicKeyDer, format: 'der', type: 'spki' });
    const verified = crypto.verify('sha256', signedBytes, keyObj, signatureBuf);
    if (!verified) {
      return { ok: false, reason: `Passkey ${keyType.toUpperCase()} signature verification failed.` };
    }
    return { ok: true, origin: clientData.origin };
  } catch (err) {
    return { ok: false, reason: err?.message || 'Passkey verification error.' };
  }
}

// -----------------------------------------------------------------------------
// Zero-Fee Bank / Merchant Credit Alert Parser & HMAC Signature Verification
// -----------------------------------------------------------------------------
export function signBankWebhookPayload(rawBody, webhookSecret) {
  return crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
}

export function verifyBankWebhookSignature(rawBody, signatureHex, webhookSecret) {
  if (!rawBody || !signatureHex || !webhookSecret) return false;
  const expected = signBankWebhookPayload(rawBody, webhookSecret);
  const a = Buffer.from(String(signatureHex).trim().toLowerCase());
  const b = Buffer.from(expected.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function parseBankCreditAlert(rawText = '') {
  const text = String(rawText || '');
  // Extract INR amount: matches Rs. 499.00, INR 199, ₹699.50, credited for Rs 99
  const amountMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : null;

  // Extract 12-digit UTR / Ref No / UPI Ref
  const utrMatch =
    text.match(/(?:utr|ref(?:\s*no)?|upi(?:\s*ref)?|txn(?:\s*id)?)[:\s/-]*([0-9]{12})\b/i) ||
    text.match(/\b([0-9]{12})\b/);
  const utr = utrMatch ? utrMatch[1] : null;

  // Extract RoomKhata unique Order Reference Code e.g. RK-8492AB
  const orderMatch = text.match(/\b(RK-[A-Z0-9]{5,10})\b/i);
  const orderCode = orderMatch ? orderMatch[1].toUpperCase() : null;

  return { amount, utr, orderCode };
}

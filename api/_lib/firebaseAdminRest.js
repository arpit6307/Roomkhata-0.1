import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { base64UrlEncode } from './vaultSecurity.js';

let cachedOAuthToken = null;
let cachedOAuthExpiryMs = 0;

export function getServiceAccountConfig() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return parsed;
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  const project_id = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  const client_email = process.env.FIREBASE_CLIENT_EMAIL;
  const private_key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (project_id && client_email && private_key) {
    return { project_id, client_email, private_key };
  }
  return null;
}

export function isFirebaseAdminConfigured() {
  return Boolean(getServiceAccountConfig());
}

export async function getGoogleAccessToken() {
  const sa = getServiceAccountConfig();
  if (!sa) {
    throw new Error('Firebase Service Account credentials are not configured on the server.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedOAuthToken && Date.now() < cachedOAuthExpiryMs - 300_000) {
    return { token: cachedOAuthToken, projectId: sa.project_id };
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signature = base64UrlEncode(
    crypto.createSign('RSA-SHA256').update(unsignedJwt).sign(sa.private_key)
  );
  const assertion = `${unsignedJwt}.${signature}`;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Failed to mint Google OAuth2 token.');
  }

  cachedOAuthToken = data.access_token;
  cachedOAuthExpiryMs = Date.now() + (data.expires_in || 3600) * 1000;
  return { token: cachedOAuthToken, projectId: sa.project_id };
}

export async function verifyFirebaseIdToken(idToken) {
  if (!idToken) throw new Error('Missing Firebase ID token.');

  if (isFirebaseAdminConfigured()) {
    const { token, projectId } = await getGoogleAccessToken();
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken }),
      }
    );
    const data = await resp.json();
    const user = data?.users?.[0];
    if (!resp.ok || !user?.localId) {
      throw new Error(data?.error?.message || 'Invalid or expired Firebase session.');
    }
    let customClaims = {};
    try {
      customClaims = user.customAttributes ? JSON.parse(user.customAttributes) : {};
    } catch {}
    return {
      uid: user.localId,
      email: (user.email || '').toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
      displayName: user.displayName || '',
      customClaims,
      lastLoginAt: user.lastLoginAt || null,
    };
  }

  // Fallback for Firebase Web API Key verification (when Admin SDK service account not set yet)
  const webApiKey = process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  if (!webApiKey) {
    throw new Error('Server cannot verify Firebase tokens (no Service Account or Web API Key).');
  }

  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  const data = await resp.json();
  const user = data?.users?.[0];
  if (!resp.ok || !user?.localId) {
    throw new Error(data?.error?.message || 'Firebase session verification failed.');
  }
  let customClaims = {};
  try {
    customClaims = user.customAttributes ? JSON.parse(user.customAttributes) : {};
  } catch {}
  return {
    uid: user.localId,
    email: (user.email || '').toLowerCase(),
    emailVerified: Boolean(user.emailVerified),
    displayName: user.displayName || '',
    customClaims,
    lastLoginAt: user.lastLoginAt || null,
  };
}

export async function setSuperAdminCustomClaim(uid, claims = { superAdmin: true }) {
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        localId: uid,
        customAttributes: JSON.stringify(claims),
      }),
    }
  );
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || 'Failed to update custom claims.');
  }
  return data;
}

export async function listAllAuthUsers(maxResults = 300) {
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:batchGet?maxResults=${maxResults}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || 'Unable to query Firebase Auth directory.');
  }
  return (data.users || []).map((u) => {
    let claims = {};
    try {
      claims = u.customAttributes ? JSON.parse(u.customAttributes) : {};
    } catch {}
    const providers = (u.providerUserInfo || []).map((p) => p.providerId);
    const isAnonymous = !u.email && providers.length === 0;
    return {
      uid: u.localId,
      email: u.email || '',
      displayName: u.displayName || '',
      disabled: Boolean(u.disabled),
      isAnonymous,
      createdAtMs: Number(u.createdAt || 0),
      lastLoginAtMs: Number(u.lastLoginAt || 0),
      providers,
      superAdmin: Boolean(claims.superAdmin),
    };
  });
}

export async function lookupAuthUserByEmail(email) {
  if (!isFirebaseAdminConfigured() || !email) return null;
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: [String(email).trim().toLowerCase()] }),
    }
  );
  const data = await resp.json().catch(() => ({}));
  const u = data?.users?.[0];
  if (!resp.ok || !u?.localId) return null;
  return { uid: u.localId, email: u.email || '', displayName: u.displayName || '' };
}

export async function deleteFirebaseAuthUser(uid) {
  if (!uid) throw new Error('Missing uid');
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:delete`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId: uid }),
    }
  );
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    if (/USER_NOT_FOUND/i.test(data?.error?.message || '')) return true;
    throw new Error(data?.error?.message || 'Failed to delete Auth account.');
  }
  return true;
}

export async function revokeFirebaseRefreshTokens(uid) {
  if (!uid) throw new Error('Missing uid');
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localId: uid,
        validSince: String(Math.floor(Date.now() / 1000)),
      }),
    }
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data?.error?.message || 'Failed to revoke sessions.');
  return true;
}

export async function setFirebaseAuthDisabled(uid, disabled = true) {
  if (!uid) throw new Error('Missing uid');
  const { token, projectId } = await getGoogleAccessToken();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localId: uid,
        disableUser: Boolean(disabled),
      }),
    }
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (/USER_NOT_FOUND/i.test(data?.error?.message || '')) return false;
    throw new Error(data?.error?.message || 'Failed to update Auth lock state.');
  }
  return true;
}

// -----------------------------------------------------------------------------
// Typed Firestore REST Encoder & Decoder
// -----------------------------------------------------------------------------
export function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('stringValue' in v) return v.stringValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map((i) => fromFirestoreValue(i));
  if ('mapValue' in v) {
    const out = {};
    for (const [k, inner] of Object.entries(v.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(inner);
    }
    return out;
  }
  return null;
}

export function fromFirestoreDoc(docJson) {
  if (!docJson?.name) return null;
  const id = docJson.name.split('/').pop();
  const out = { id };
  for (const [k, v] of Object.entries(docJson.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export async function firestoreGetDoc(docPath) {
  const { token, projectId } = await getGoogleAccessToken();
  const cleanPath = docPath.replace(/^\/+/, '');
  const resp = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${cleanPath}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (resp.status === 404) return null;
  const data = await resp.json();
  if (!resp.ok) throw new Error(data?.error?.message || `Firestore get failed: ${cleanPath}`);
  return fromFirestoreDoc(data);
}

export async function firestoreSetDoc(docPath, obj, merge = true) {
  const { token, projectId } = await getGoogleAccessToken();
  const cleanPath = docPath.replace(/^\/+/, '');
  const fields = {};
  const fieldPaths = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
      fieldPaths.push(k);
    }
  }
  const params = new URLSearchParams();
  if (merge) {
    fieldPaths.forEach((fp) => params.append('updateMask.fieldPaths', fp));
  }
  const qs = params.toString();
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${cleanPath}` +
    (qs ? `?${qs}` : '');
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data?.error?.message || `Firestore write failed: ${cleanPath}`);
  return fromFirestoreDoc(data);
}

export async function firestoreListCollection(collectionPath, pageSize = 200) {
  const { token, projectId } = await getGoogleAccessToken();
  const cleanPath = collectionPath.replace(/^\/+/, '');
  const resp = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${cleanPath}?pageSize=${pageSize}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (resp.status === 404) return [];
  const data = await resp.json();
  if (!resp.ok) throw new Error(data?.error?.message || `Firestore list failed: ${cleanPath}`);
  return (data.documents || []).map((d) => fromFirestoreDoc(d));
}

export async function firestoreDeleteDoc(docPath) {
  const { token, projectId } = await getGoogleAccessToken();
  const cleanPath = docPath.replace(/^\/+/, '');
  const resp = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${cleanPath}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (resp.status === 404) return true;
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.error?.message || `Firestore delete failed: ${cleanPath}`);
  }
  return true;
}

// -----------------------------------------------------------------------------
// Local Dev Store Adapter (.roomkhata_dev_vault.json, gitignored, non-prod ONLY)
// Used when testing locally on `npm run dev` before Service Account env vars exist
// -----------------------------------------------------------------------------
const DEV_VAULT_FILE = path.resolve(process.cwd(), '.roomkhata_dev_vault.json');

export function isLocalDevBridgeAllowed() {
  return process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production';
}

export function readDevVaultStore() {
  try {
    if (!fs.existsSync(DEV_VAULT_FILE)) {
      return {
        founderUid: null,
        founderEmail: null,
        passkeys: [],
        totpSecret: null,
        totpEnabled: false,
        pinHash: null,
        payoutConfig: {
          merchantUpiId: process.env.MERCHANT_UPI_ID || '',
          brandName: process.env.MERCHANT_BRAND_NAME || 'RoomKhata',
          webhookSecret: '',
          autoGraceMinutes: 0,
        },
        orders: {},
        utrRegistry: {},
        rateLimits: {},
        challenges: {},
        privateAudit: [],
        recycleBin: [],
        snapshots: [],
      };
    }
    return JSON.parse(fs.readFileSync(DEV_VAULT_FILE, 'utf8'));
  } catch {
    return {
      passkeys: [],
      payoutConfig: { merchantUpiId: '', brandName: 'RoomKhata', webhookSecret: '', autoGraceMinutes: 0 },
      orders: {},
      utrRegistry: {},
      rateLimits: {},
      challenges: {},
      privateAudit: [],
      recycleBin: [],
      snapshots: [],
    };
  }
}

export function writeDevVaultStore(next) {
  if (!isLocalDevBridgeAllowed()) return;
  fs.writeFileSync(DEV_VAULT_FILE, JSON.stringify(next, null, 2), 'utf8');
}

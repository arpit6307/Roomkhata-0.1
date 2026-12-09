export function isPasskeySupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.isSecureContext &&
      window.PublicKeyCredential &&
      navigator.credentials
  );
}

function b64UrlToUint8(b64url) {
  const normalized = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const raw = atob(normalized + pad);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function bufToB64Url(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function enrollFounderPasskey({ challenge, userId, userName, deviceLabel }) {
  if (!isPasskeySupported()) {
    throw new Error('Biometric Passkey requires HTTPS or localhost secure context.');
  }

  const publicKey = {
    challenge: b64UrlToUint8(challenge),
    rp: {
      name: 'RoomKhata Sovereign Vault',
      id: window.location.hostname,
    },
    user: {
      id: new TextEncoder().encode(String(userId || 'founder')),
      name: String(userName || 'founder@roomkhata.app'),
      displayName: String(deviceLabel || 'Founder Device'),
    },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 }, // ES256 (TouchID / FaceID / Windows Hello)
      { type: 'public-key', alg: -257 }, // RS256 fallback
    ],
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      userVerification: 'required',
      residentKey: 'preferred',
    },
    timeout: 60000,
    attestation: 'none',
  };

  const credential = await navigator.credentials.create({ publicKey });
  if (!credential || !credential.response) {
    throw new Error('Passkey creation cancelled.');
  }

  const spki = credential.response.getPublicKey?.();
  if (!spki) {
    throw new Error('Browser did not export SPKI public key. Try Chrome, Edge, or Safari.');
  }
  const alg = credential.response.getPublicKeyAlgorithm?.() || -7;

  return {
    credentialId: credential.id,
    publicKeyBase64: bufToB64Url(spki),
    algorithm: alg,
    deviceLabel: deviceLabel || navigator.platform || 'Founder Device',
    challenge,
  };
}

export async function verifyFounderPasskey({ challenge, allowCredentialIds = [] }) {
  if (!isPasskeySupported()) {
    throw new Error('Biometric Passkey requires HTTPS or localhost.');
  }

  const publicKey = {
    challenge: b64UrlToUint8(challenge),
    rpId: window.location.hostname,
    userVerification: 'required',
    timeout: 60000,
    ...(allowCredentialIds.length > 0
      ? {
          allowCredentials: allowCredentialIds.map((id) => ({
            type: 'public-key',
            id: b64UrlToUint8(id),
          })),
        }
      : {}),
  };

  const assertion = await navigator.credentials.get({ publicKey });
  if (!assertion || !assertion.response) {
    throw new Error('Biometric unlock cancelled.');
  }

  return {
    credentialId: assertion.id,
    clientDataJSON: bufToB64Url(assertion.response.clientDataJSON),
    authenticatorData: bufToB64Url(assertion.response.authenticatorData),
    signature: bufToB64Url(assertion.response.signature),
  };
}

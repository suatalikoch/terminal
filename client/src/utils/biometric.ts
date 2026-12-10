import { Capacitor } from '@capacitor/core';

const BIOMETRIC_ENABLED_KEY = 'p212_biometric_lock';
const WEBAUTHN_CRED_KEY = 'p212_webauthn_cred_id';

export function isBiometricLockEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const raw = localStorage.getItem(BIOMETRIC_ENABLED_KEY);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  // Default ON for native iOS/Android app launches; OFF on web until enabled in Settings
  return Capacitor.isNativePlatform();
}

export function setBiometricLockEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(BIOMETRIC_ENABLED_KEY, String(enabled));
}

export async function isWebAuthnPlatformAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(b64: string): ArrayBuffer {
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function registerWebAuthnBiometric(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials?.create) {
    return false;
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Terminal Portfolio' },
        user: {
          id: userId,
          name: 'terminal-owner',
          displayName: 'Terminal Owner'
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 60000
      }
    })) as PublicKeyCredential | null;

    if (!cred) return false;
    localStorage.setItem(WEBAUTHN_CRED_KEY, bufferToBase64Url(cred.rawId));
    return true;
  } catch {
    return false;
  }
}

export async function authenticateBiometric(reason = 'Unlock Terminal'): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
      const info = await BiometricAuth.checkBiometry();
      if (!info.isAvailable && !info.deviceIsSecure) {
        return true;
      }
      await BiometricAuth.authenticate({
        reason,
        cancelTitle: 'Cancel',
        allowDeviceCredential: true
      });
      return true;
    } catch {
      return false;
    }
  }

  // Web / PWA: verify via enrolled platform WebAuthn credential if present
  const credId = typeof window !== 'undefined' ? localStorage.getItem(WEBAUTHN_CRED_KEY) : null;
  if (credId && window.PublicKeyCredential && navigator.credentials?.get) {
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ id: base64UrlToBuffer(credId), type: 'public-key' }],
          userVerification: 'required',
          timeout: 60000
        }
      });
      return Boolean(assertion);
    } catch {
      return false;
    }
  }

  // If no WebAuthn credential is enrolled on web, allow unlock so user isn't locked out
  return true;
}

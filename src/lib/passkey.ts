/**
 * WebAuthn / FIDO2 Passkeys Helper for Fantasy Forge Creations.
 * Supports Biometric Authentication (Touch ID, Face ID, Windows Hello) & Hardware Security Keys (YubiKey).
 */

import { PasskeyCredential } from '../types';

// Helper: Convert ArrayBuffer to Base64URL string
export function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// Helper: Convert Base64URL string to Uint8Array
export function base64UrlToBuffer(base64url: string): Uint8Array {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Helper: Generate a cryptographically secure random challenge
export function generateRandomChallenge(length: number = 32): Uint8Array {
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  return array;
}

/**
 * Checks if Passkeys (WebAuthn) are supported by the user's current browser.
 */
export async function isPasskeySupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  
  if (!window.PublicKeyCredential) {
    return false;
  }

  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      const isAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      return isAvailable;
    }
    return true;
  } catch (err) {
    console.warn('Error checking passkey platform authenticator:', err);
    return true;
  }
}

/**
 * Detects friendly default name based on User-Agent / Platform
 */
export function getDefaultDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Security Key';
  
  const ua = navigator.userAgent;
  if (/Macintosh/i.test(ua)) {
    return 'MacBook Touch ID / Passkey';
  } else if (/iPhone/i.test(ua)) {
    return 'iPhone Face ID / Passkey';
  } else if (/iPad/i.test(ua)) {
    return 'iPad Touch/Face ID';
  } else if (/Android/i.test(ua)) {
    return 'Android Biometric Passkey';
  } else if (/Windows/i.test(ua)) {
    return 'Windows Hello / Security Key';
  }
  return 'Hardware Passkey / Security Key';
}

/**
 * Registers a new Passkey for the current user using navigator.credentials.create
 */
export async function registerPasskey(
  user: { uid: string; email: string; displayName?: string },
  customName?: string
): Promise<PasskeyCredential> {
  if (!window.PublicKeyCredential) {
    throw new Error('Passkeys (WebAuthn) are not supported by this browser.');
  }

  const challenge = generateRandomChallenge(32);
  const userIdBuffer = new TextEncoder().encode(user.uid);
  const rpId = window.location.hostname;

  const createOptions: CredentialCreationOptions = {
    publicKey: {
      challenge: challenge.buffer as ArrayBuffer,
      rp: {
        name: 'Fantasy Forge Creations',
        id: rpId === 'localhost' ? 'localhost' : rpId
      },
      user: {
        id: userIdBuffer.buffer as ArrayBuffer,
        name: user.email || 'adventurer',
        displayName: user.displayName || user.email || 'Adventurer'
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },  // ES256 (standard)
        { alg: -257, type: 'public-key' } // RS256 (fallback)
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform', // Platform (TouchID/FaceID/Windows Hello) or roaming
        userVerification: 'preferred',
        residentKey: 'preferred'
      },
      timeout: 60000,
      attestation: 'none'
    }
  };

  try {
    // Attempt platform authenticator first
    let credential: any;
    try {
      credential = await navigator.credentials.create(createOptions);
    } catch (e: any) {
      // If platform fails (e.g. user wants cross-platform YubiKey), retry without attachment restriction
      if (createOptions.publicKey?.authenticatorSelection) {
        delete (createOptions.publicKey.authenticatorSelection as any).authenticatorAttachment;
      }
      credential = await navigator.credentials.create(createOptions);
    }

    if (!credential || !credential.id) {
      throw new Error('Failed to create passkey. No credential returned.');
    }

    const rawIdBase64 = bufferToBase64Url(credential.rawId);
    const friendlyName = customName?.trim() || getDefaultDeviceName();

    return {
      id: rawIdBase64,
      name: friendlyName,
      createdAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString()
    };
  } catch (err: any) {
    if (err.name === 'NotAllowedError') {
      throw new Error('Passkey registration was cancelled or timed out.');
    } else if (err.name === 'InvalidStateError') {
      throw new Error('This authenticator / passkey is already registered.');
    }
    throw new Error(err.message || 'Failed to register passkey.');
  }
}

/**
 * Authenticates the user with one of their registered Passkeys using navigator.credentials.get
 */
export async function authenticateWithPasskey(
  allowedCredentials?: PasskeyCredential[]
): Promise<{ success: boolean; credentialId?: string; error?: string }> {
  if (!window.PublicKeyCredential) {
    return { success: false, error: 'Passkeys (WebAuthn) are not supported on this device.' };
  }

  const challenge = generateRandomChallenge(32);
  const rpId = window.location.hostname;

  const allowList: PublicKeyCredentialDescriptor[] = (allowedCredentials || []).map(c => ({
    id: base64UrlToBuffer(c.id).buffer as ArrayBuffer,
    type: 'public-key'
  }));

  const getOptions: CredentialRequestOptions = {
    publicKey: {
      challenge: challenge.buffer as ArrayBuffer,
      rpId: rpId === 'localhost' ? 'localhost' : rpId,
      allowCredentials: allowList.length > 0 ? allowList : undefined,
      userVerification: 'preferred',
      timeout: 60000
    }
  };

  try {
    const assertion: any = await navigator.credentials.get(getOptions);
    if (!assertion || !assertion.id) {
      return { success: false, error: 'Passkey verification failed.' };
    }

    const credId = bufferToBase64Url(assertion.rawId);
    return {
      success: true,
      credentialId: credId
    };
  } catch (err: any) {
    if (err.name === 'NotAllowedError') {
      return { success: false, error: 'Passkey biometric prompt was cancelled or timed out.' };
    }
    return { success: false, error: err.message || 'Passkey authentication failed.' };
  }
}

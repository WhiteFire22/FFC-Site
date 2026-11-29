import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';

export interface MfaSetupData {
  secret: string;
  uri: string;
  qrCodeUrl: string;
  backupCodes: string[];
}

/**
 * Generates a new TOTP secret, URI, QR code, and backup recovery codes.
 */
export async function generateMfaSecret(userEmail: string, appName: string = 'Fantasy Forge'): Promise<MfaSetupData> {
  const secret = new OTPAuth.Secret({ size: 20 });
  const secretBase32 = secret.base32;

  const totp = new OTPAuth.TOTP({
    issuer: appName,
    label: userEmail || 'Adventurer',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: secret,
  });

  const uri = totp.toString();
  const qrCodeUrl = await QRCode.toDataURL(uri, {
    width: 250,
    margin: 2,
    color: {
      dark: '#1e293b',
      light: '#ffffff'
    }
  });

  const backupCodes = generateBackupCodes(8);

  return {
    secret: secretBase32,
    uri,
    qrCodeUrl,
    backupCodes
  };
}

/**
 * Validates a 6-digit TOTP token against a base32 secret.
 */
export function verifyTotpToken(secretBase32: string, token: string, userEmail?: string, appName: string = 'Fantasy Forge'): boolean {
  if (!secretBase32 || !token) return false;
  
  const cleanToken = token.replace(/\s+/g, '').trim();
  if (cleanToken.length !== 6 || !/^\d+$/.test(cleanToken)) {
    return false;
  }

  try {
    const totp = new OTPAuth.TOTP({
      issuer: appName,
      label: userEmail || 'Adventurer',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secretBase32),
    });

    // Window 1 allows 30 seconds clock drift forward or backward
    const delta = totp.validate({ token: cleanToken, window: 1 });
    return delta !== null;
  } catch (err) {
    console.error('TOTP verification error:', err);
    return false;
  }
}

/**
 * Generates random emergency recovery backup codes (format: XXXX-XXXX).
 */
export function generateBackupCodes(count: number = 8): string[] {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];

  for (let i = 0; i < count; i++) {
    let codePart1 = '';
    let codePart2 = '';
    for (let j = 0; j < 4; j++) {
      codePart1 += chars.charAt(Math.floor(Math.random() * chars.length));
      codePart2 += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    codes.push(`${codePart1}-${codePart2}`);
  }

  return codes;
}

/**
 * Validates if an input code is in the user's available backup codes list.
 */
export function verifyBackupCode(inputCode: string, backupCodes: string[]): { valid: boolean; remainingCodes: string[] } {
  if (!inputCode || !backupCodes || backupCodes.length === 0) {
    return { valid: false, remainingCodes: backupCodes || [] };
  }

  const normalizedInput = inputCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  
  const matchIndex = backupCodes.findIndex(code => {
    const normalizedCode = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return normalizedCode === normalizedInput;
  });

  if (matchIndex !== -1) {
    const remainingCodes = [...backupCodes];
    remainingCodes.splice(matchIndex, 1);
    return { valid: true, remainingCodes };
  }

  return { valid: false, remainingCodes: backupCodes };
}

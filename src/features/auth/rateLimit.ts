import AsyncStorage from '@react-native-async-storage/async-storage';

interface AttemptBucket {
  attempts: number;
  blockedUntil: number | null;
  firstAttemptAt: number;
}

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 60 * 1000; // 1 minute cooldown

function storageKey(action: string, identifier: string) {
  return `APPLYGHANTI_RATE_${action}_${identifier.trim().toLowerCase()}`;
}

export async function checkClientRateLimit(
  action: 'sign_in' | 'sign_up' | 'forgot_password',
  identifier: string
): Promise<{ allowed: boolean; waitSeconds: number }> {
  const key = storageKey(action, identifier);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return { allowed: true, waitSeconds: 0 };

  const bucket = JSON.parse(raw) as AttemptBucket;
  const now = Date.now();

  if (bucket.blockedUntil && bucket.blockedUntil > now) {
    return { allowed: false, waitSeconds: Math.ceil((bucket.blockedUntil - now) / 1000) };
  }

  if (now - bucket.firstAttemptAt > WINDOW_MS) {
    await AsyncStorage.removeItem(key);
    return { allowed: true, waitSeconds: 0 };
  }

  return { allowed: true, waitSeconds: 0 };
}

export async function recordAuthFailure(
  action: 'sign_in' | 'sign_up' | 'forgot_password',
  identifier: string
): Promise<{ waitSeconds: number }> {
  const key = storageKey(action, identifier);
  const raw = await AsyncStorage.getItem(key);
  const now = Date.now();

  let bucket: AttemptBucket = raw
    ? (JSON.parse(raw) as AttemptBucket)
    : { attempts: 0, blockedUntil: null, firstAttemptAt: now };

  if (now - bucket.firstAttemptAt > WINDOW_MS) {
    bucket = { attempts: 0, blockedUntil: null, firstAttemptAt: now };
  }

  bucket.attempts += 1;
  let waitSeconds = 0;

  if (bucket.attempts >= MAX_ATTEMPTS) {
    const multiplier = Math.min(8, Math.pow(2, bucket.attempts - MAX_ATTEMPTS));
    bucket.blockedUntil = now + BASE_LOCKOUT_MS * multiplier;
    waitSeconds = Math.ceil((BASE_LOCKOUT_MS * multiplier) / 1000);
  }

  await AsyncStorage.setItem(key, JSON.stringify(bucket));
  return { waitSeconds };
}

export async function clearAuthFailures(
  action: 'sign_in' | 'sign_up' | 'forgot_password',
  identifier: string
): Promise<void> {
  await AsyncStorage.removeItem(storageKey(action, identifier));
}

export function mapAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox or spam folder.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a minute before trying again.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Network error. Please check your internet connection and retry.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password does not meet the minimum security requirement (8+ chars, uppercase, number).';
  }
  return message || 'Authentication failed. Please try again.';
}

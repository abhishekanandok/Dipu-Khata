import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

const PIN_KEY = 'lock.pin';
const FINGERPRINT_KEY = 'lock.fingerprint';
const TRIES_KEY = 'lock.tries';

export const FREE_TRIES = 5;
const AWAY_LIMIT_MS = 60_000;

const hashPin = (pin: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

/** 30 seconds after the fifth wrong try, then twice as long each time, up to an hour. */
const waitAfter = (tries: number) =>
  tries < FREE_TRIES ? 0 : Math.min(3600, 30 * 2 ** (tries - FREE_TRIES)) * 1000;

interface LockState {
  ready: boolean;
  hasPin: boolean;
  fingerprint: boolean;
  locked: boolean;
  tries: number;
  waitUntil: number;
  load: () => Promise<void>;
  setPin: (pin: string, fingerprint: boolean) => Promise<void>;
  setFingerprint: (on: boolean) => Promise<void>;
  removePin: () => Promise<void>;
  unlock: (pin: string) => Promise<boolean>;
  unlockWithFingerprint: (prompt: string, cancel: string) => Promise<boolean>;
  /** Call when the app comes back, with how long it was away. */
  returned: (awayMs: number) => void;
}

export const useLockStore = create<LockState>((set, get) => ({
  ready: false,
  hasPin: false,
  fingerprint: false,
  locked: false,
  tries: 0,
  waitUntil: 0,

  load: async () => {
    const [pin, fingerprint, tries] = await Promise.all([
      SecureStore.getItemAsync(PIN_KEY),
      SecureStore.getItemAsync(FINGERPRINT_KEY),
      SecureStore.getItemAsync(TRIES_KEY),
    ]);
    set({
      ready: true,
      hasPin: !!pin,
      locked: !!pin,
      fingerprint: fingerprint === '1',
      ...(tries ? JSON.parse(tries) : {}),
    });
  },

  setPin: async (pin, fingerprint) => {
    const salt = Crypto.randomUUID();
    await SecureStore.setItemAsync(PIN_KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
    await SecureStore.deleteItemAsync(TRIES_KEY);
    set({ hasPin: true, locked: false, tries: 0, waitUntil: 0 });
    await get().setFingerprint(fingerprint);
  },

  setFingerprint: async (on) => {
    await SecureStore.setItemAsync(FINGERPRINT_KEY, on ? '1' : '0');
    set({ fingerprint: on });
  },

  removePin: async () => {
    await SecureStore.deleteItemAsync(PIN_KEY);
    await SecureStore.deleteItemAsync(TRIES_KEY);
    set({ hasPin: false, locked: false, tries: 0, waitUntil: 0 });
  },

  unlock: async (pin) => {
    if (Date.now() < get().waitUntil) return false;
    // Count the try before checking it, so closing the app cannot buy free guesses.
    const tries = get().tries + 1;
    const waitUntil = Date.now() + waitAfter(tries);
    await SecureStore.setItemAsync(TRIES_KEY, JSON.stringify({ tries, waitUntil }));
    const saved = JSON.parse((await SecureStore.getItemAsync(PIN_KEY)) ?? 'null');
    if (saved && (await hashPin(pin, saved.salt)) === saved.hash) {
      await SecureStore.deleteItemAsync(TRIES_KEY);
      set({ locked: false, tries: 0, waitUntil: 0 });
      return true;
    }
    set({ tries, waitUntil });
    return false;
  },

  unlockWithFingerprint: async (promptMessage, cancelLabel) => {
    if (!get().fingerprint) return false;
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel,
      disableDeviceFallback: true,
      biometricsSecurityLevel: 'strong',
    });
    if (!result.success) return false;
    await SecureStore.deleteItemAsync(TRIES_KEY);
    set({ locked: false, tries: 0, waitUntil: 0 });
    return true;
  },

  returned: (awayMs) => {
    // A clock moved backwards counts as a long time away.
    if (get().hasPin && (awayMs >= AWAY_LIMIT_MS || awayMs < 0)) set({ locked: true });
  },
}));

/** Whether this phone has a fingerprint sensor with a finger already saved on it. */
export async function canUseFingerprint(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) >= LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG;
}

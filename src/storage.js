// Persistent key/value storage: native preferences on Android and iOS, localStorage on the web.
import { Preferences } from '@capacitor/preferences';

export async function read(key, fallback) {
  try {
    const { value } = await Preferences.get({ key });
    return value ? JSON.parse(value) : fallback;
  } catch { return fallback; }
}

export function write(key, value) {
  return Preferences.set({ key, value: JSON.stringify(value) }).catch(e => console.warn('storage', e));
}

// Local notifications of the daily reading, in the Android and iOS apps only. Not yet tried on a real device.
// Two of them: one each day at a chosen time, and one in the evening when the reading of the day is not finished.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { currentLang, t } from '../i18n.js';
import { evenings, portion } from './logic.js';
import { journey, reading } from './store.js';

export const canRemind = () => Capacitor.isNativePlatform();
const ICON = 'ic_reading'; // android/app/src/main/res/drawable

export async function setReminder(on, time) {
  if (!canRemind()) return false;
  await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
  if (!on) return true;
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  const [hour, minute] = time.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: [{ id: 1, title: t('appName'), body: t('remindBody'), smallIcon: ICON, schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
  return true;
}

// The evening one is on from the start, as soon as there is a daily reading; the phone still has to allow notifications, no app can
// do without that. The page cannot run at that time: the coming evenings are planned ahead, and tonight's is taken back once the
// reading is done. Two weeks without opening the app: no more reminders. iOS keeps 64 notifications, 60 are for the prayers.
const EVENINGS = Array.from({ length: Capacitor.getPlatform() === 'ios' ? 3 : 14 }, (_, i) => 2000 + i);
export const isReadingReminder = id => id === 1 || EVENINGS.includes(id);
export let refused = false; // wanted, but the phone does not allow it
let queue = Promise.resolve(), planned = '';
/** ask: the reader has just asked for it, the permission may be requested. again: even if nothing has changed. */
export function setEvenings({ ask = false, again = ask } = {}) {
  if (canRemind()) queue = queue.then(() => planEvenings(ask, again)).catch(e => { planned = ''; console.warn('evening reminder failed', e); });
  return queue;
}
async function planEvenings(ask, again) {
  const r = reading(), { on, time } = journey.evening;
  const list = on && r.set ? evenings(new Date(), EVENINGS.length, time, portion(r).done) : [], key = [currentLang(), ...list.map(Number)].join();
  if (!again && key === planned) return; // sent at each page turned
  planned = key;
  await LocalNotifications.cancel({ notifications: EVENINGS.map(id => ({ id })) });
  refused = list.length > 0 && (await (ask ? LocalNotifications.requestPermissions() : LocalNotifications.checkPermissions())).display !== 'granted';
  if (list.length && !refused) {
    // without this check, Android would open its "Alarms & reminders" settings: "around nine" is enough here
    const exact = Capacitor.getPlatform() !== 'android' || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
    const text = { title: t('eveTitle'), body: t('eveBody'), largeBody: t('eveBody'), smallIcon: ICON, isExactNotification: exact };
    await LocalNotifications.schedule({ notifications: list.map((at, i) => ({ id: EVENINGS[i], ...text, schedule: { at, allowWhileIdle: true } })) });
  }
  document.dispatchEvent(new Event('evenings'));
}
/** From the button shown while notifications are refused. False: the phone will not ask again, only its settings can change that. */
export async function askEvenings() {
  if ((await LocalNotifications.checkPermissions()).display === 'denied') return false;
  await setEvenings({ ask: true });
  return true;
}

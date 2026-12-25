// A daily local notification, in the Android and iOS apps only. Not yet tried on a real device.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { t } from '../i18n.js';

export const canRemind = () => Capacitor.isNativePlatform();

export async function setReminder(on, time) {
  if (!canRemind()) return false;
  await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
  if (!on) return true;
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  const [hour, minute] = time.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: [{ id: 1, title: t('appName'), body: t('remindBody'), schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
  return true;
}

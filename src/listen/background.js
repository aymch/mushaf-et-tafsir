// Android: listening with the screen off, and buttons on the lock screen. The sound stays in the page;
// PlaybackService.java only keeps the app awake while something is playing. iOS needs none of this (UIBackgroundModes).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { surah } from '../data.js';
import { t } from '../i18n.js';
import { onPlayer, pause, player, reciter, skip, stop, toggle } from './player.js';

const PLAYING = ['loading', 'playing', 'gap'];

export function wireBackground() {
  if (Capacitor.getPlatform() !== 'android') return;
  const Playback = registerPlugin('Playback');
  const failed = e => console.warn('playback', e);
  const actions = {
    play: () => { if (!PLAYING.includes(player.status)) toggle(); },
    pause, stop, next: () => skip(1), previous: () => skip(-1),
  };
  Playback.addListener('action', ({ action }) => actions[action]?.());
  let sent = '';
  onPlayer(() => {
    if (player.status === 'idle' || player.status === 'missing') {
      if (sent) Playback.stop().catch(failed);
      sent = '';
      return;
    }
    const state = {
      title: `${surah(player.s)[1]}${reciter().surahServer ? '' : ` ${player.s}:${player.a}`}`, artist: reciter().name, playing: PLAYING.includes(player.status),
      channel: t('listenTitle'), previous: t('bgPrevious'), play: t('bgPlay'), pause: t('bgPause'), next: t('bgNext'), stop: t('bgStop'),
    };
    const key = JSON.stringify(state);
    if (key === sent) return;
    sent = key;
    Playback.update(state).catch(failed);
  });
}

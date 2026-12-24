package com.mushaftafsir.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

/**
 * Foreground service shown while a recitation is under way: Android then lets the app go on with the screen off,
 * and offers the buttons on the lock screen. Everything here runs on the main thread.
 */
public class PlaybackService extends Service {

    static class State {
        String title, artist, channel, previous, play, pause, next, stop;
        boolean playing;
    }

    interface Listener {
        void onAction(String action);
    }

    private static final String TAG = "Playback";
    private static final String CHANNEL = "playback";
    private static final int ID = 900;
    private static final long AWAKE = 3 * 60 * 60 * 1000L; // renewed at each verse; a limit in case something goes wrong

    private static Listener listener;
    private static State state; // null: nothing to play
    private static PlaybackService running;
    private static boolean starting;

    private MediaSession session;
    private PowerManager.WakeLock awake;
    // earphones pulled out: silence, rather than the loudspeaker
    private final BroadcastReceiver unplugged = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            send("pause");
        }
    };

    static void setListener(Listener l) {
        listener = l;
    }

    private static void send(String action) {
        if (listener != null) listener.onAction(action);
    }

    static void show(Context context, State next) {
        state = next;
        if (running != null) running.refresh();
        else if (!starting && next.playing) {
            Intent intent = new Intent(context, PlaybackService.class);
            starting = true;
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent);
                else context.startService(intent);
            } catch (IllegalStateException e) { // refused when the app is not on screen: the sound goes on without the service
                starting = false;
                Log.w(TAG, "service refused", e);
            }
        }
    }

    static void end() {
        state = null;
        if (running != null) running.finish(); // still starting: onStartCommand will see that there is nothing to play
    }

    @Override
    public void onCreate() {
        super.onCreate();
        session = new MediaSession(this, TAG);
        session.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                send("play");
            }

            @Override
            public void onPause() {
                send("pause");
            }

            @Override
            public void onSkipToNext() {
                send("next");
            }

            @Override
            public void onSkipToPrevious() {
                send("previous");
            }

            @Override
            public void onStop() {
                send("stop");
            }

            @Override
            public void onCustomAction(String action, android.os.Bundle extras) {
                send(action);
            }
        });
        PowerManager power = (PowerManager) getSystemService(POWER_SERVICE);
        awake = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "al-khalil:playback");
        awake.setReferenceCounted(false);
        registerReceiver(unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null) { // a button of the notification
            send(intent.getAction());
            if (running == null) stopSelf();
            return START_NOT_STICKY;
        }
        starting = false;
        // always shown first, even if the recitation was stopped meanwhile: Android requires it
        Notification notification = notification(state == null ? new State() : state);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(ID, notification);
        } catch (IllegalStateException e) {
            Log.w(TAG, "foreground refused", e);
            stopSelf();
            return START_NOT_STICKY;
        }
        running = this;
        if (state == null) finish();
        else refresh();
        return START_NOT_STICKY;
    }

    private void refresh() {
        State s = state;
        long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP;
        session.setMetadata(new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, s.title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, s.artist)
            .build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(actions)
            .addCustomAction("stop", label(s.stop), android.R.drawable.ic_menu_close_clear_cancel)
            .setState(s.playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
            .build());
        session.setActive(true);
        if (s.playing) awake.acquire(AWAKE);
        else if (awake.isHeld()) awake.release();
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(ID, notification(s));
    }

    private static String label(String text) {
        return text == null || text.isEmpty() ? "·" : text;
    }

    private Notification.Action button(int icon, String text, String action, int code) {
        Intent intent = new Intent(this, PlaybackService.class).setAction(action);
        PendingIntent pending = PendingIntent.getService(this, code, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label(text), pending).build();
    }

    private Notification notification(State s) {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, label(s.channel), NotificationManager.IMPORTANCE_LOW);
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(channel);
            builder = new Notification.Builder(this, CHANNEL);
        } else builder = new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        return builder
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(s.title)
            .setContentText(s.artist)
            .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setShowWhen(false)
            .setOngoing(s.playing)
            .addAction(button(android.R.drawable.ic_media_previous, s.previous, "previous", 1))
            .addAction(s.playing
                ? button(android.R.drawable.ic_media_pause, s.pause, "pause", 2)
                : button(android.R.drawable.ic_media_play, s.play, "play", 3))
            .addAction(button(android.R.drawable.ic_media_next, s.next, "next", 4))
            .addAction(button(android.R.drawable.ic_menu_close_clear_cancel, s.stop, "stop", 5))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
            .build();
    }

    private void finish() {
        running = null;
        if (awake.isHeld()) awake.release();
        stopForeground(true);
        stopSelf();
    }

    // the app was swiped away from the recent ones: the page stops, and the sound with it
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        end();
    }

    @Override
    public void onDestroy() {
        running = null;
        if (awake.isHeld()) awake.release();
        unregisterReceiver(unplugged);
        session.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

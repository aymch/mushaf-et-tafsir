package com.mushaftafsir.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import java.io.File;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Plays the adhan at the time of the prayer, screen off or app closed, with a button to stop it. The volume is that of the alarms.
 * A phone set on silent, vibrate or "do not disturb", or in a call, only receives the notification.
 */
public class AdhanService extends Service implements AudioManager.OnAudioFocusChangeListener {

    private static final String TAG = "Adhan", STOP = "stop", ENTRY = "entry";
    private static final String CHANNEL = "adhan", REMINDERS = "prayer";
    private static final int ID = 901;
    private static final int FADE = 800; // ms, when only the beginning is wanted

    private static PowerManager.WakeLock awake; // from the alarm until the player holds its own

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable watch = this::watchEnd;
    private JSONObject entry;
    private MediaPlayer player;
    private AudioFocusRequest focus;

    static void ring(Context context, JSONObject entry) {
        if (file(context, entry) != null && !quiet(context)) {
            if (awake == null) {
                awake = context.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "al-khalil:adhan");
                awake.setReferenceCounted(false);
            }
            awake.acquire(10000);
            Intent intent = new Intent(context, AdhanService.class).putExtra(ENTRY, entry.toString());
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent);
                else context.startService(intent);
                return;
            } catch (IllegalStateException e) { // refused, for instance when exact alarms are no longer allowed
                Log.w(TAG, "service refused", e);
            }
        }
        context.getSystemService(NotificationManager.class).notify(ID, notification(context, entry, REMINDERS));
    }

    private static File file(Context context, JSONObject entry) {
        String name = entry.optString("file");
        File file = new File(context.getFilesDir(), "adhan/" + name);
        return name.matches("[a-z0-9-]+\\.mp3") && file.length() > 0 ? file : null;
    }

    private static boolean quiet(Context context) {
        AudioManager audio = context.getSystemService(AudioManager.class);
        int filter = context.getSystemService(NotificationManager.class).getCurrentInterruptionFilter();
        return audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL
            || audio.getMode() != AudioManager.MODE_NORMAL // in a call
            || (filter != NotificationManager.INTERRUPTION_FILTER_ALL && filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction())) {
            finish(true);
            return START_NOT_STICKY;
        }
        release(); // the previous one, if it is still under way
        try {
            entry = new JSONObject(intent.getStringExtra(ENTRY));
        } catch (JSONException e) {
            entry = new JSONObject();
        }
        getSystemService(NotificationManager.class).cancel(ID); // that of the previous prayer: this one must be seen
        Notification shown = notification(this, entry, CHANNEL);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(ID, shown, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(ID, shown);
            play();
        } catch (Exception e) { // foreground refused, unreadable file: the notification stays
            Log.w(TAG, "adhan not played", e);
            finish(false);
        }
        return START_NOT_STICKY;
    }

    private void play() throws Exception {
        File file = file(this, entry);
        if (file == null) throw new IllegalStateException("no file");
        AudioAttributes sound = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build();
        AudioManager audio = getSystemService(AudioManager.class);
        // what was playing stops meanwhile, and goes on afterwards
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(sound)
                .setOnAudioFocusChangeListener(this, main)
                .build();
            audio.requestAudioFocus(focus);
        } else audio.requestAudioFocus(this, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
        player = new MediaPlayer();
        player.setAudioAttributes(sound);
        player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        player.setDataSource(file.getPath());
        player.setOnPreparedListener(p -> {
            p.start();
            if (entry.optInt("end") > 0) main.post(watch);
        });
        player.setOnCompletionListener(p -> finish(false));
        player.setOnErrorListener((p, what, extra) -> {
            finish(false);
            return true;
        });
        player.prepareAsync();
    }

    // only the beginning: fades out after the first takbirs
    private void watchEnd() {
        if (player == null) return;
        int left = entry.optInt("end") - player.getCurrentPosition();
        if (left <= 0) {
            finish(false);
            return;
        }
        if (left < FADE) player.setVolume((float) left / FADE, (float) left / FADE);
        main.postDelayed(watch, Math.min(left, left < 2 * FADE ? 40 : 400));
    }

    // a call, or another app that starts playing
    @Override
    public void onAudioFocusChange(int change) {
        if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) finish(false);
    }

    /** stopped: by the user, who has seen the notification; otherwise it stays, without its button. */
    private void finish(boolean stopped) {
        release();
        stopForeground(stopped ? STOP_FOREGROUND_REMOVE : STOP_FOREGROUND_DETACH);
        if (!stopped && entry != null) getSystemService(NotificationManager.class).notify(ID, notification(this, entry, null));
        stopSelf();
    }

    private void release() {
        main.removeCallbacks(watch);
        if (player != null) {
            player.release();
            player = null;
        }
        AudioManager audio = getSystemService(AudioManager.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (focus != null) audio.abandonAudioFocusRequest(focus);
            focus = null;
        } else audio.abandonAudioFocus(this);
    }

    /** kind: CHANNEL while the adhan is playing, REMINDERS for a notification with the sound of the phone, null once it is over. */
    private static Notification notification(Context context, JSONObject entry, String kind) {
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        boolean playing = CHANNEL.equals(kind), reminder = REMINDERS.equals(kind);
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel adhan = new NotificationChannel(CHANNEL, name(entry, "channel"), NotificationManager.IMPORTANCE_HIGH);
            adhan.setSound(null, null); // the adhan itself is the sound
            notifications.createNotificationChannel(adhan);
            notifications.createNotificationChannel(new NotificationChannel(REMINDERS, name(entry, "reminders"), NotificationManager.IMPORTANCE_DEFAULT));
            builder = new Notification.Builder(context, reminder ? REMINDERS : CHANNEL);
        } else {
            builder = new Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH);
            if (reminder) builder.setDefaults(Notification.DEFAULT_ALL);
        }
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        builder.setSmallIcon(R.drawable.ic_adhan)
            .setColor(0xFF0A4A3A)
            .setContentTitle(entry.optString("title"))
            .setContentText(entry.optString("body"))
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .setCategory(playing ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(!reminder)
            .setAutoCancel(!playing)
            .setOngoing(playing);
        if (playing) {
            Intent intent = new Intent(context, AdhanService.class).setAction(STOP);
            PendingIntent stop = PendingIntent.getService(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            builder.addAction(new Notification.Action.Builder(Icon.createWithResource(context, android.R.drawable.ic_menu_close_clear_cancel), entry.optString("stop"), stop).build());
            builder.setDeleteIntent(stop); // pushed away: silence too
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return builder.build();
    }

    private static String name(JSONObject entry, String key) {
        String text = entry.optString(key);
        return text.isEmpty() ? "·" : text; // Android refuses a channel without a name
    }

    @Override
    public void onDestroy() {
        if (player != null) release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

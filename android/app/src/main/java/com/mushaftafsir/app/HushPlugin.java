package com.mushaftafsir.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * No beep while reciting (src/memo/voice.js): the speech recognition of the phone plays one each time it starts, after
 * every pause, and has no option against it. The media volume is muted while it listens, and only that one: the ringer
 * and the alarms are left alone. The sound always comes back: when the app is left, or at the next start after a crash.
 */
@CapacitorPlugin(name = "Hush")
public class HushPlugin extends Plugin {

    private static final String MUTED = "muted";

    private boolean wanted = false;

    @Override
    public void load() {
        sound(); // the app was stopped while listening
    }

    @PluginMethod
    public void set(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            wanted = on;
            if (on) hush();
            else sound();
            call.resolve();
        });
    }

    @Override
    protected void handleOnPause() {
        sound();
    }

    @Override
    protected void handleOnResume() {
        if (wanted) hush();
    }

    @Override
    protected void handleOnDestroy() {
        sound();
    }

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    private SharedPreferences kept() {
        return getContext().getSharedPreferences("hush", Context.MODE_PRIVATE);
    }

    private void hush() {
        AudioManager audio = audio();
        if (audio == null || audio.isStreamMute(AudioManager.STREAM_MUSIC)) return; // muted by the user: not ours to give back
        kept().edit().putBoolean(MUTED, true).commit(); // written before, in case the app is stopped right after
        audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, 0);
    }

    private void sound() {
        if (!kept().getBoolean(MUTED, false)) return;
        AudioManager audio = audio();
        if (audio != null) audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0);
        kept().edit().remove(MUTED).apply();
    }
}

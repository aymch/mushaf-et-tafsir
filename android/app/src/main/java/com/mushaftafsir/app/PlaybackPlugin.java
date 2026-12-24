package com.mushaftafsir.app;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Link between the player of the page (src/listen/background.js) and PlaybackService.
 * The sound itself stays in the page: the service only keeps the app awake and shows the buttons.
 */
@CapacitorPlugin(name = "Playback")
public class PlaybackPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void load() {
        PlaybackService.setListener(action -> notifyListeners("action", new JSObject().put("action", action)));
    }

    @PluginMethod
    public void update(PluginCall call) {
        PlaybackService.State state = new PlaybackService.State();
        state.title = call.getString("title", "");
        state.artist = call.getString("artist", "");
        state.playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
        state.channel = call.getString("channel", "");
        state.previous = call.getString("previous", "");
        state.play = call.getString("play", "");
        state.pause = call.getString("pause", "");
        state.next = call.getString("next", "");
        state.stop = call.getString("stop", "");
        main.post(() -> {
            PlaybackService.show(getContext(), state);
            call.resolve();
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            PlaybackService.end();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        PlaybackService.setListener(null);
        PlaybackService.end(); // the page is gone, and the sound with it
    }
}

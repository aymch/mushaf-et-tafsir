package com.mushaftafsir.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashSet;
import java.util.Set;

/**
 * The position, for the town and the mosques nearby (src/prayer/place.js), which blurs it at once. Asked to the phone itself rather than to the web view,
 * which often finds nothing indoors with the approximate position alone, and cannot say why.
 * The phone lets the user give the exact position or the approximate one: both will do.
 * Refused with a code: DENIED, OFF (the location of the phone is switched off) or TIMEOUT.
 */
@CapacitorPlugin(
    name = "Place",
    permissions = {
        @Permission(alias = PlacePlugin.PLACE, strings = { Manifest.permission.ACCESS_COARSE_LOCATION }),
        @Permission(alias = PlacePlugin.EXACT, strings = { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class PlacePlugin extends Plugin {

    static final String PLACE = "place";
    static final String EXACT = "exact";
    private static final long PATIENCE = 20 * 1000L;
    private static final long A_MOMENT = 6 * 1000L; // for a sharper position, once a first one is there
    private static final float SHARP = 50f; // metres
    private static final long STILL = 10 * 60 * 1000L; // after that, the user may have gone anywhere
    private static final float NEARBY = 5000f;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Set<Search> searches = new HashSet<>();

    @PluginMethod
    public void find(PluginCall call) {
        // whoever gave the approximate position before the exact one was asked for is asked once; an answer is not asked again
        boolean asked = getPermissionState(EXACT) != PermissionState.PROMPT;
        if (asked && getPermissionState(PLACE) == PermissionState.GRANTED) main.post(() -> new Search(call).start());
        else requestPermissionForAlias(EXACT, call, "answered");
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        if (getPermissionState(PLACE) == PermissionState.GRANTED) main.post(() -> new Search(call).start());
        else call.reject("The position was refused", "DENIED");
    }

    /** Opens the settings of the phone: its location switch, or what this app is allowed to do. */
    @PluginMethod
    public void settings(PluginCall call) {
        Intent screen = "OFF".equals(call.getString("why"))
            ? new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        try {
            getActivity().startActivity(screen);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("No such settings on this phone", "NONE", e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        for (Search search : new HashSet<>(searches)) search.end();
    }

    /** Asks every source of the phone at once; the first answer wins (the first sharp one if it is worth it), and failing that the last known position. */
    private class Search implements LocationListener {

        private final PluginCall call;
        private final LocationManager phone = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        private final Runnable giveUp = this::giveUp;
        private final long fresh; // a position known for less than that is the answer
        private final boolean exact;
        private Location last = null;
        private boolean hurried = false;

        Search(PluginCall call) {
            this.call = call;
            this.fresh = call.getInt("minutes", 30) * 60 * 1000L;
            this.exact = call.getBoolean("exact", false) && getPermissionState(EXACT) == PermissionState.GRANTED;
        }

        void start() {
            if (phone == null || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && !phone.isLocationEnabled())) {
                call.reject("The location is switched off", "OFF");
                return;
            }
            searches.add(this);
            boolean asked = false;
            for (String source : phone.getAllProviders()) {
                try {
                    Location known = phone.getLastKnownLocation(source);
                    if (known != null && better(known)) last = known;
                    if (LocationManager.PASSIVE_PROVIDER.equals(source) || !phone.isProviderEnabled(source)) continue;
                    phone.requestLocationUpdates(source, 0, 0, this, Looper.getMainLooper());
                    asked = true;
                } catch (SecurityException | IllegalArgumentException e) {
                    // this source gives precise positions only (before Android 12), or is not there: the others are enough
                }
            }
            if (last != null && age(last) < fresh && enough(last)) answer(last);
            else if (asked) main.postDelayed(giveUp, PATIENCE);
            else if (last != null) answer(last);
            else {
                end();
                call.reject("No source of position is switched on", "OFF");
            }
        }

        private long age(Location at) {
            return (SystemClock.elapsedRealtimeNanos() - at.getElapsedRealtimeNanos()) / 1000000L;
        }

        private boolean enough(Location at) {
            return !exact || at.getAccuracy() <= SHARP;
        }

        /** Than the one already there: a fresh one before an old one; then the sharpest of the fresh, or the latest of the old. */
        private boolean better(Location at) {
            if (last == null) return true;
            boolean now = age(at) < fresh, before = age(last) < fresh;
            if (now != before) return now;
            return now && exact ? at.getAccuracy() < last.getAccuracy() : age(at) < age(last);
        }

        private void giveUp() {
            if (last != null) answer(last);
            else {
                end();
                call.reject("No position found in time", "TIMEOUT");
            }
        }

        void end() {
            main.removeCallbacks(giveUp);
            phone.removeUpdates(this);
            searches.remove(this);
        }

        @Override
        public void onLocationChanged(Location at) {
            if (!searches.contains(this)) return; // already answered
            if (enough(at)) {
                answer(at);
                return;
            }
            if (better(at)) last = at;
            if (hurried) return;
            hurried = true;
            main.removeCallbacks(giveUp);
            main.postDelayed(giveUp, A_MOMENT);
        }

        private void answer(Location at) {
            end();
            float accuracy = age(at) < STILL ? at.getAccuracy() : Math.max(NEARBY, at.getAccuracy());
            call.resolve(new JSObject().put("lat", at.getLatitude()).put("lng", at.getLongitude()).put("accuracy", accuracy));
        }

        // before Android 11 these three have no body of their own: without them the app would stop
        @Override
        public void onProviderEnabled(String source) {}

        @Override
        public void onProviderDisabled(String source) {}

        @Override
        @SuppressWarnings("deprecation")
        public void onStatusChanged(String source, int status, Bundle extras) {}
    }
}

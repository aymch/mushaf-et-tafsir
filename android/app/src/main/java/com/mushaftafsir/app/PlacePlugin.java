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
 * The approximate position, for the town (src/prayer/place.js). Asked to the phone itself rather than to the web view,
 * which often finds nothing indoors with the approximate position alone, and cannot say why.
 * Refused with a code: DENIED, OFF (the location of the phone is switched off) or TIMEOUT.
 */
@CapacitorPlugin(
    name = "Place",
    permissions = @Permission(alias = PlacePlugin.PLACE, strings = { Manifest.permission.ACCESS_COARSE_LOCATION })
)
public class PlacePlugin extends Plugin {

    static final String PLACE = "place";
    private static final long PATIENCE = 20 * 1000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Set<Search> searches = new HashSet<>();

    @PluginMethod
    public void find(PluginCall call) {
        if (getPermissionState(PLACE) == PermissionState.GRANTED) main.post(() -> new Search(call).start());
        else requestPermissionForAlias(PLACE, call, "answered");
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

    /** Asks every source of the phone at once; the first answer wins, and failing that the last known position. */
    private class Search implements LocationListener {

        private final PluginCall call;
        private final LocationManager phone = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        private final Runnable giveUp = this::giveUp;
        private final long fresh; // a position known for less than that is the answer
        private Location last = null;

        Search(PluginCall call) {
            this.call = call;
            this.fresh = call.getInt("minutes", 30) * 60 * 1000L;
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
                    if (known != null && (last == null || age(known) < age(last))) last = known;
                    if (LocationManager.PASSIVE_PROVIDER.equals(source) || !phone.isProviderEnabled(source)) continue;
                    phone.requestLocationUpdates(source, 0, 0, this, Looper.getMainLooper());
                    asked = true;
                } catch (SecurityException | IllegalArgumentException e) {
                    // this source gives precise positions only (before Android 12), or is not there: the others are enough
                }
            }
            if (last != null && age(last) < fresh) onLocationChanged(last);
            else if (asked) main.postDelayed(giveUp, PATIENCE);
            else if (last != null) onLocationChanged(last);
            else {
                end();
                call.reject("No source of position is switched on", "OFF");
            }
        }

        private long age(Location at) {
            return (SystemClock.elapsedRealtimeNanos() - at.getElapsedRealtimeNanos()) / 1000000L;
        }

        private void giveUp() {
            if (last != null) onLocationChanged(last);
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
            end();
            call.resolve(new JSObject().put("lat", at.getLatitude()).put("lng", at.getLongitude()).put("accuracy", at.getAccuracy()));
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

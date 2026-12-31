package com.mushaftafsir.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.Looper;
import android.view.Surface;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The compass, for the Qibla (src/prayer/compass.js). Asked to the phone itself: a web page is given a direction, but never told
 * that the compass needs calibrating, or that a magnet is near. Directions are from the magnetic north; the page corrects them.
 */
@CapacitorPlugin(name = "Compass")
public class CompassPlugin extends Plugin implements SensorEventListener {

    private static final int EVERY = 33 * 1000; // microseconds: about 30 times a second

    private final Handler main = new Handler(Looper.getMainLooper());
    private final float[] turned = new float[9];
    private final float[] vector = new float[4];
    private float[] pull = null; // gravity and field, for a phone that does not put its sensors together itself
    private float[] field = null;
    private int status = -1; // of the magnetic sensor: 0 (not to be trusted) to 3
    private double strength = 0; // microteslas, over the last second or so
    private boolean wanted = false;
    private boolean fused = false;

    private SensorManager sensors() {
        return (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
    }

    /** Resolves { found: false } on a phone without a compass. Then "turn" events, until stop. */
    @PluginMethod
    public void start(PluginCall call) {
        main.post(() -> {
            wanted = true;
            call.resolve(new JSObject().put("found", listen()));
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            wanted = false;
            rest();
            call.resolve();
        });
    }

    private boolean listen() {
        rest();
        SensorManager sensors = sensors();
        if (sensors == null) return false;
        Sensor magnetic = sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
        if (magnetic == null) return false; // without it, no direction would be the north
        Sensor direction = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (direction == null) direction = sensors.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
        fused = direction != null;
        if (direction == null) direction = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (direction == null) return false;
        return sensors.registerListener(this, direction, EVERY, main) & sensors.registerListener(this, magnetic, EVERY, main);
    }

    private void rest() {
        SensorManager sensors = sensors();
        if (sensors != null) sensors.unregisterListener(this);
        status = -1;
        strength = 0;
        pull = null;
        field = null;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        float[] v = event.values;
        int type = event.sensor.getType();
        if (type == Sensor.TYPE_MAGNETIC_FIELD) {
            double now = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
            strength = strength == 0 ? now : strength + (now - strength) * .06;
            status = event.accuracy;
            field = smooth(field, v);
            return;
        }
        double error = -1;
        if (fused) {
            System.arraycopy(v, 0, vector, 0, Math.min(4, v.length)); // some phones fail on a longer one
            if (v.length < 4) vector[3] = (float) Math.sqrt(Math.max(0, 1 - v[0] * v[0] - v[1] * v[1] - v[2] * v[2]));
            SensorManager.getRotationMatrixFromVector(turned, vector);
            if (v.length > 4 && v[4] > 0) error = Math.toDegrees(v[4]);
        } else {
            pull = smooth(pull, v);
            if (field == null || !SensorManager.getRotationMatrix(turned, null, pull, field)) return;
        }
        JSObject turn = new JSObject();
        // the top of the screen, whichever way it is turned, then what is behind it: how much to the east, how much to the north
        int side = side();
        int x = side == 90 ? 1 : side == 270 ? -1 : 0;
        int y = side == 0 ? 1 : side == 180 ? -1 : 0;
        turn.put("upE", turned[0] * x + turned[1] * y);
        turn.put("upN", turned[3] * x + turned[4] * y);
        turn.put("backE", -turned[2]);
        turn.put("backN", -turned[5]);
        turn.put("status", status);
        turn.put("error", error);
        turn.put("strength", strength);
        notifyListeners("turn", turn);
    }

    private static float[] smooth(float[] before, float[] now) {
        float[] out = new float[3];
        for (int i = 0; i < 3; i++) out[i] = before == null ? now[i] : before[i] + (now[i] - before[i]) * .15f;
        return out;
    }

    @SuppressWarnings("deprecation")
    private int side() {
        if (getActivity() == null) return 0;
        switch (getActivity().getWindowManager().getDefaultDisplay().getRotation()) {
            case Surface.ROTATION_90:
                return 90;
            case Surface.ROTATION_180:
                return 180;
            case Surface.ROTATION_270:
                return 270;
            default:
                return 0;
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        if (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) status = accuracy;
    }

    @Override
    protected void handleOnPause() {
        rest(); // nothing runs while the app is hidden
    }

    @Override
    protected void handleOnResume() {
        if (wanted) listen();
    }

    @Override
    protected void handleOnDestroy() {
        wanted = false;
        rest();
    }
}

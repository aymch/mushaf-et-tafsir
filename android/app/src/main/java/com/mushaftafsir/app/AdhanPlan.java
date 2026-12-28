package com.mushaftafsir.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The adhans to come, given by the page (src/prayer/adhan.js) for the next thirty days and kept here, so that they still
 * ring once the app is closed or the phone restarted. One alarm at a time: each one sets the next.
 */
final class AdhanPlan {

    private static final String KEY = "plan";
    private static final long LATE = 30 * 60 * 1000L; // later than that, the reminder is of no use

    private AdhanPlan() {}

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences("adhan", Context.MODE_PRIVATE);
    }

    static void save(Context context, JSONArray list) {
        store(context).edit().putString(KEY, list.toString()).apply();
        arm(context);
    }

    private static JSONArray list(Context context) {
        try {
            return new JSONArray(store(context).getString(KEY, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static boolean exact(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    /** Sets the alarm of the next adhan, or removes it when there is none. */
    static void arm(Context context) {
        JSONArray list = list(context);
        long now = System.currentTimeMillis(), next = 0;
        for (int i = 0; i < list.length(); i++) {
            long at = at(list, i);
            if (at > now && (next == 0 || at < next)) next = at;
        }
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        Intent intent = new Intent(context, AdhanReceiver.class).setAction(AdhanReceiver.RING);
        PendingIntent ring = PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (next == 0) alarms.cancel(ring);
        else if (exact(context)) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, ring);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, ring); // the permission was taken back since
    }

    /** The adhan whose time has just come, or null. */
    static JSONObject due(Context context) {
        JSONArray list = list(context);
        long now = System.currentTimeMillis(), latest = 0;
        JSONObject due = null;
        for (int i = 0; i < list.length(); i++) {
            long at = at(list, i);
            if (at <= now + 1000 && now - at < LATE && at > latest) {
                latest = at;
                due = list.optJSONObject(i);
            }
        }
        return due;
    }

    private static long at(JSONArray list, int i) {
        JSONObject one = list.optJSONObject(i);
        return one == null ? 0 : one.optLong("at");
    }
}

package com.mushaftafsir.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONObject;

/** The time of a prayer has come; or the phone has restarted, the app was updated, the clock changed: the alarm is set again. */
public class AdhanReceiver extends BroadcastReceiver {

    static final String RING = "com.mushaftafsir.app.ADHAN";

    @Override
    public void onReceive(Context context, Intent intent) {
        JSONObject due = RING.equals(intent.getAction()) ? AdhanPlan.due(context) : null;
        AdhanPlan.arm(context);
        if (due != null) AdhanService.ring(context, due);
    }
}

package com.mushaftafsir.app;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Link between the prayer screen (src/prayer/adhan.js) and the alarms of the phone. */
@CapacitorPlugin(name = "Adhan")
public class AdhanPlugin extends Plugin {

    /** list: { at, title, body, stop, channel, reminders, file, end }, or empty to remove them all. */
    @PluginMethod
    public void set(PluginCall call) {
        AdhanPlan.save(getContext(), call.getArray("list", new JSArray()));
        call.resolve(new JSObject().put("exact", AdhanPlan.exact(getContext())));
    }
}

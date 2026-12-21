package app.noted.phone;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import org.json.JSONException;
import org.json.JSONObject;

/** AlarmManager calls this at the alarm time. It updates the alarm and starts the ringing service. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        if (!AlarmStore.ACTION_FIRE.equals(action)) {
            // phone restarted, app updated, clock or time zone changed: schedule again
            AlarmStore.scheduleAll(c);
            return;
        }
        String id = intent.getStringExtra(AlarmStore.EXTRA_ID);
        if (id == null) return;
        JSONObject a = AlarmStore.find(c, id);
        if (a == null || !a.optBoolean("on", true)) { AlarmStore.scheduleAll(c); return; }
        long now = System.currentTimeMillis();
        try {
            long snz = a.optLong("snoozeAt", 0);
            if (snz > 0 && snz <= now + 60_000) a.put("snoozeAt", 0);
            else if (a.optJSONArray("days") == null || a.optJSONArray("days").length() == 0) a.put("on", false);
        } catch (JSONException ignored) {}
        if (a.optBoolean("test")) AlarmStore.remove(c, id);
        else {
            AlarmStore.put(c, a);
            AlarmStore.addEvent(c, "fired", id, now);
        }
        AlarmStore.scheduleAll(c);

        Intent ring = new Intent(c, RingService.class).setAction(RingService.ACTION_RING).putExtra(AlarmStore.EXTRA_ID, id);
        ContextCompat.startForegroundService(c, ring);
    }
}

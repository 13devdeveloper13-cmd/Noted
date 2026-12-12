package app.noted.phone;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The bridge between the web app (js/native.js) and the phone's alarm system. */
@CapacitorPlugin(
    name = "NotedAlarm",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class NotedAlarmPlugin extends Plugin {
    private static NotedAlarmPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    static void notifyRing(String id) {
        NotedAlarmPlugin p = instance;
        if (p != null) p.notifyListeners("ring", new JSObject().put("id", id), true);
        if (p != null && p.getActivity() instanceof MainActivity) {
            MainActivity a = (MainActivity) p.getActivity();
            a.runOnUiThread(() -> a.showOverLock(true));
        }
    }

    static void notifyQuiet(String id) {
        NotedAlarmPlugin p = instance;
        if (p != null) p.notifyListeners("quiet", new JSObject().put("id", id), true);
        if (p != null && p.getActivity() instanceof MainActivity) {
            MainActivity a = (MainActivity) p.getActivity();
            a.runOnUiThread(() -> a.showOverLock(false));
        }
    }

    /** Replace the list of alarms and schedule them. */
    @PluginMethod
    public void sync(PluginCall call) {
        JSArray list = call.getArray("alarms", new JSArray());
        Context c = getContext();
        JSONArray clean = new JSONArray();
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.optJSONObject(i);
            if (a != null && !a.optString("id").isEmpty()) clean.put(a);
        }
        JSONObject test = AlarmStore.find(c, "noted-test"); // keep a pending test alarm
        if (test != null && test.optLong("snoozeAt", 0) > System.currentTimeMillis()) clean.put(test);
        AlarmStore.saveAll(c, clean);
        AlarmStore.scheduleAll(c);
        JSObject r = new JSObject();
        r.put("soonest", AlarmStore.prefs(c).getLong("soonest", 0));
        call.resolve(r);
    }

    /** Stop/snooze/fired that happened while the app was closed. */
    @PluginMethod
    public void takeEvents(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("events", new JSArray(AlarmStore.takeEvents(getContext()).toString())); }
        catch (JSONException e) { r.put("events", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void ringing(PluginCall call) {
        JSObject r = new JSObject();
        r.put("id", RingService.ringingId);
        call.resolve(r);
    }

    /** The app took care of the alarm (Stop, Snooze or ticked the item off): go quiet. */
    @PluginMethod
    public void stopRinging(PluginCall call) {
        if (RingService.ringingId != null) {
            Intent i = new Intent(getContext(), RingService.class).setAction(RingService.ACTION_DISMISS);
            try { getContext().startService(i); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    /** The app is open and plays the alarm's own sound mix: silence the phone's alarm sound, keep the rest. */
    @PluginMethod
    public void muteSound(PluginCall call) {
        if (RingService.ringingId != null) {
            Intent i = new Intent(getContext(), RingService.class).setAction(RingService.ACTION_MUTE);
            try { getContext().startService(i); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    /** What the phone allows, so the app can show a setup card. */
    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        boolean fsi = true;
        if (Build.VERSION.SDK_INT >= 34) fsi = c.getSystemService(NotificationManager.class).canUseFullScreenIntent();
        r.put("fullScreen", fsi);
        r.put("exact", AlarmStore.canExact(c));
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        r.put("battery", pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("sdk", Build.VERSION.SDK_INT);
        r.put("maker", Build.MANUFACTURER);
        call.resolve(r);
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject r = new JSObject();
            r.put("granted", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
            call.resolve(r);
            return;
        }
        requestPermissionForAlias("notifications", call, "notifCallback");
    }

    @PermissionCallback
    private void notifCallback(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(r);
    }

    /** Open the right phone settings page: notifications, fullScreen, exact, battery. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        String what = call.getString("what", "app");
        Context c = getContext();
        String pkg = c.getPackageName();
        Intent i;
        switch (what) {
            case "notifications":
                i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
                break;
            case "fullScreen":
                i = Build.VERSION.SDK_INT >= 34
                    ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + pkg))
                    : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
                break;
            case "exact":
                i = Build.VERSION.SDK_INT >= 31
                    ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + pkg))
                    : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
                break;
            case "battery":
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + pkg));
                break;
            default:
                i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getActivity().startActivity(i);
        } catch (Exception e) {
            Intent f = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(f);
        }
        call.resolve();
    }

    /** Ring in a few seconds, to test that alarms work with the app closed. */
    @PluginMethod
    public void testIn(PluginCall call) {
        int secs = call.getInt("seconds", 10);
        Context c = getContext();
        long at = System.currentTimeMillis() + secs * 1000L;
        try {
            JSONObject a = new JSONObject()
                .put("id", "noted-test").put("time", "00:00").put("days", new JSONArray())
                .put("snoozeAt", at).put("label", "Test alarm").put("body", "Alarms work with the app closed.")
                .put("snooze", 1).put("vib", true).put("on", true).put("test", true);
            AlarmStore.put(c, a);
        } catch (JSONException ignored) {}
        AlarmStore.scheduleAll(c);
        call.resolve();
    }
}
